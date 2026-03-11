import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase-api";
import type { Diagnosis } from "@/app/api/diagnose/route";

export async function POST(req: NextRequest) {
  // ── 1. Auth ───────────────────────────────────────────────
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const supabase = getServerSupabase(token);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Invalid session." }, { status: 401 });
  }

  // ── 2. Kill switch ────────────────────────────────────────
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_blocked")
    .eq("id", user.id)
    .single();

  if (profile?.is_blocked) {
    return NextResponse.json(
      { error: "Your account has been disabled." },
      { status: 403 }
    );
  }

  // ── 3. Parse body ─────────────────────────────────────────
  const { diagnosisId, message } = await req.json();

  if (!diagnosisId || !message?.trim()) {
    return NextResponse.json({ error: "Missing diagnosisId or message." }, { status: 400 });
  }

  // ── 4. Load original diagnosis (RLS ensures ownership) ────
  const { data: diagnosisRow } = await supabase
    .from("diagnoses")
    .select("diagnosis, description")
    .eq("id", diagnosisId)
    .eq("user_id", user.id)
    .single();

  if (!diagnosisRow) {
    return NextResponse.json({ error: "Diagnosis not found." }, { status: 404 });
  }

  const original = diagnosisRow.diagnosis as Diagnosis;

  // ── 5. Load message history ───────────────────────────────
  const { data: history } = await supabase
    .from("messages")
    .select("role, content")
    .eq("diagnosis_id", diagnosisId)
    .order("created_at", { ascending: true });

  // ── 6. Save user message ──────────────────────────────────
  await supabase.from("messages").insert({
    diagnosis_id: diagnosisId,
    user_id: user.id,
    role: "user",
    content: message.trim(),
  });

  // ── 7. Build Claude messages ──────────────────────────────
  const systemPrompt = `You are HouseMend AI, a friendly home repair expert. The user has already received a diagnosis for their home problem:

Problem: ${original.problemName}
Explanation: ${original.explanation}
Steps: ${original.steps.join("; ")}
Danger Level: ${original.dangerLevel}

Answer their follow-up questions helpfully and concisely in plain English. Keep responses under 120 words. Stay focused on this specific repair. If they ask something completely unrelated to home repair, gently redirect them. Be warm and encouraging.`;

  const claudeMessages: Anthropic.MessageParam[] = [
    ...(history ?? []).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content as string,
    })),
    { role: "user", content: message.trim() },
  ];

  // ── 8. Call Claude ────────────────────────────────────────
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 512,
      system: systemPrompt,
      messages: claudeMessages,
    });

    const raw = response.content[0];
    if (raw.type !== "text") throw new Error("Unexpected response type.");

    const reply = raw.text.trim();

    // ── 9. Save assistant response ────────────────────────────
    await supabase.from("messages").insert({
      diagnosis_id: diagnosisId,
      user_id: user.id,
      role: "assistant",
      content: reply,
    });

    return NextResponse.json({ content: reply });
  } catch (err) {
    console.error("Follow-up error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
