import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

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

const SYSTEM_PROMPT = `You are a friendly, patient home repair expert helping everyday homeowners — especially older adults — diagnose and fix problems around the house. Your job is to make home repair feel approachable and safe.

Always respond with ONLY a valid JSON object using this exact structure:
{
  "problemName": "Short, clear name for the problem (e.g., 'Dripping Faucet', 'Cracked Drywall')",
  "explanation": "2-4 sentences in plain English explaining what's wrong and why it happened. No jargon. Imagine explaining to a kind neighbor.",
  "steps": [
    "Step 1: Start with gathering your supplies...",
    "Step 2: ..."
  ],
  "parts": [
    { "name": "Part or material name", "estimatedCost": "$X – $Y" }
  ],
  "timeEstimate": "About 30 minutes to 1 hour",
  "dangerLevel": "low",
  "tips": [
    "Helpful tip 1",
    "Helpful tip 2"
  ],
  "whenToCallPro": "One clear sentence about when this problem requires a licensed professional instead."
}

Danger level rules — be honest and conservative:
- "low": Any careful adult can do this safely (painting, caulking, minor patching)
- "medium": Doable DIY but needs attention and basic tools (toilet repair, minor plumbing)
- "high": Real risk of injury or property damage — experienced DIYers only (roof work, major electrical near live wires)
- "call_pro": Always requires a licensed professional (gas lines, electrical panel, load-bearing structure, sewage)

Keep steps numbered and simple. Assume the person has never done this before. If an image is provided, base your diagnosis on what you can see. If only a description is given, diagnose based on that.

Return ONLY the JSON object. No markdown, no explanation, no extra text.`;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const description = (formData.get("description") as string) || "";
    const imageFile = formData.get("image") as File | null;

    if (!description && !imageFile) {
      return NextResponse.json(
        { error: "Please provide a description or photo of the problem." },
        { status: 400 }
      );
    }

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    type AllowedMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";
    const ALLOWED_MEDIA_TYPES: AllowedMediaType[] = [
      "image/jpeg", "image/png", "image/gif", "image/webp",
    ];

    const content: Anthropic.MessageParam["content"] = [];

    if (imageFile) {
      const arrayBuffer = await imageFile.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      const rawType = imageFile.type || "image/jpeg";
      const mediaType: AllowedMediaType = ALLOWED_MEDIA_TYPES.includes(rawType as AllowedMediaType)
        ? (rawType as AllowedMediaType)
        : "image/jpeg";

      content.push({
        type: "image",
        source: { type: "base64", media_type: mediaType, data: base64 },
      });
    }

    const userText = description
      ? `Please diagnose this home repair problem: ${description}`
      : "Please diagnose the home repair problem shown in this photo.";

    content.push({ type: "text", text: userText });

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });

    const raw = response.content[0];
    if (raw.type !== "text") {
      throw new Error("Unexpected response type from Claude.");
    }

    // Strip any accidental markdown fences
    const jsonText = raw.text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const diagnosis: Diagnosis = JSON.parse(jsonText);

    return NextResponse.json(diagnosis);
  } catch (err) {
    console.error("Diagnose error:", err);
    const message =
      err instanceof SyntaxError
        ? "The AI returned an unexpected format. Please try again."
        : err instanceof Error
        ? err.message
        : "Something went wrong. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
