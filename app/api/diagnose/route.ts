import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase-api";

export interface Diagnosis {
  problemName: string;
  explanation: string;
  steps: string[];
  parts: Array<{ name: string; estimatedCost: string }>;
  timeEstimate: string;
  dangerLevel: "low" | "medium" | "high" | "call_pro";
  tips: string[];
  whenToCallPro: string;
}

export interface DiagnoseSuccessResponse {
  diagnosisId: string;
  diagnosis: Diagnosis;
}

const MAX_DAILY = 10;

const SYSTEM_PROMPT = `You are a friendly, patient home repair expert helping everyday homeowners diagnose and fix problems around the house.

IMPORTANT — Housing filter: If the user's question is NOT related to home repair, maintenance, plumbing, electrical, HVAC, appliances, roofing, flooring, walls, doors, windows, yards, fences, garages, or other household systems, respond ONLY with this JSON:
{ "notHomeRepair": true, "message": "I'm only set up to help with home repair problems. It sounds like your question is about something else — I'm not able to help with that. If you have a home repair issue, I'm here to help!" }

Otherwise, respond with ONLY a valid JSON object using this exact structure:
{
  "problemName": "Short, clear name for the problem",
  "explanation": "2-4 sentences in plain English. No jargon. Imagine explaining to a kind neighbor.",
  "steps": ["Step 1 description", "Step 2 description"],
  "parts": [{ "name": "Part name", "estimatedCost": "$X – $Y" }],
  "timeEstimate": "About 30 minutes",
  "dangerLevel": "low",
  "tips": ["Tip 1", "Tip 2"],
  "whenToCallPro": "One sentence about when to call a professional."
}

Danger level rules:
- "low": Any careful adult can do this (painting, caulking, minor patching)
- "medium": DIY possible but needs care and basic tools (toilet repair, minor plumbing)
- "high": Significant risk — experienced DIYers only (roof work, electrical near live wires)
- "call_pro": Must be done by a licensed professional (gas lines, panel work, load-bearing, sewage)

Keep steps simple. Assume the person has never done this before.
Return ONLY the JSON. No markdown, no extra text.`;

export async function POST(req: NextRequest) {
  // ── 1. Auth ──────────────────────────────────────────────
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const supabase = getServerSupabase(token);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Invalid session. Please sign in again." }, { status: 401 });
  }

  // ── 2. Kill switch ────────────────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_blocked")
    .eq("id", user.id)
    .single();

  if (profile?.is_blocked) {
    return NextResponse.json(
      { error: "Your account has been disabled. Please contact support." },
      { status: 403 }
    );
  }

  // ── 3. Rate limit ─────────────────────────────────────────
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { count } = await supabase
    .from("diagnoses")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", startOfDay.toISOString())
    .neq("status", "failed");

  const usedToday = count ?? 0;
  if (usedToday >= MAX_DAILY) {
    return NextResponse.json(
      { error: `You've used all ${MAX_DAILY} diagnoses for today. Come back tomorrow!`, rateLimited: true },
      { status: 429 }
    );
  }

  // ── 4. Parse input ────────────────────────────────────────
  const formData = await req.formData();
  const description = (formData.get("description") as string) || "";
  const imageFile = formData.get("image") as File | null;

  if (!description.trim()) {
    return NextResponse.json(
      { error: "Please describe the problem in your own words." },
      { status: 400 }
    );
  }

  // ── 5. Save pending record ────────────────────────────────
  const { data: record, error: insertError } = await supabase
    .from("diagnoses")
    .insert({
      user_id: user.id,
      description: description.trim(),
      has_image: !!imageFile,
      status: "pending",
    })
    .select("id")
    .single();

  if (insertError || !record) {
    console.error("DB insert error:", insertError);
    return NextResponse.json({ error: "Failed to save diagnosis." }, { status: 500 });
  }

  const diagnosisId: string = record.id;

  // ── 6. Build Claude request ───────────────────────────────
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    type AllowedMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";
    const ALLOWED: AllowedMediaType[] = ["image/jpeg", "image/png", "image/gif", "image/webp"];

    const content: Anthropic.MessageParam["content"] = [];

    if (imageFile) {
      const arrayBuffer = await imageFile.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      const rawType = imageFile.type || "image/jpeg";
      const mediaType: AllowedMediaType = ALLOWED.includes(rawType as AllowedMediaType)
        ? (rawType as AllowedMediaType)
        : "image/jpeg";
      content.push({ type: "image", source: { type: "base64", media_type: mediaType, data: base64 } });
    }

    content.push({ type: "text", text: `Please diagnose this home repair problem: ${description}` });

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });

    const raw = response.content[0];
    if (raw.type !== "text") throw new Error("Unexpected Claude response type.");

    const jsonText = raw.text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(jsonText);

    // ── 7. Housing filter check ───────────────────────────────
    if (parsed.notHomeRepair) {
      await supabase
        .from("diagnoses")
        .update({ status: "failed", error_message: "not_home_repair" })
        .eq("id", diagnosisId);

      return NextResponse.json({ error: parsed.message, notHomeRepair: true }, { status: 422 });
    }

    const diagnosis = parsed as Diagnosis;

    // ── 8. Save completed diagnosis ───────────────────────────
    await supabase
      .from("diagnoses")
      .update({ status: "complete", diagnosis })
      .eq("id", diagnosisId);

    return NextResponse.json({ diagnosisId, diagnosis } satisfies DiagnoseSuccessResponse);
  } catch (err) {
    console.error("Diagnose error:", err);
    await supabase
      .from("diagnoses")
      .update({ status: "failed", error_message: String(err) })
      .eq("id", diagnosisId);

    const message =
      err instanceof SyntaxError
        ? "The AI returned an unexpected format. Please try again."
        : err instanceof Error
        ? err.message
        : "Something went wrong. Please try again.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
