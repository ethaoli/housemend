import type { Diagnosis } from "@/app/api/diagnose/route";

const DANGER_CONFIG = {
  low: {
    label: "Safe to DIY",
    emoji: "✅",
    bg: "#DCFCE7",
    color: "#166534",
    border: "#BBF7D0",
    desc: "Most homeowners can handle this repair safely.",
  },
  medium: {
    label: "DIY with Care",
    emoji: "⚠️",
    bg: "#FEF9C3",
    color: "#854D0E",
    border: "#FDE68A",
    desc: "Doable at home — read all steps carefully first.",
  },
  high: {
    label: "Experienced DIYers Only",
    emoji: "🔶",
    bg: "#FFEDD5",
    color: "#9A3412",
    border: "#FED7AA",
    desc: "Real risks involved. When in doubt, call a pro.",
  },
  call_pro: {
    label: "Call a Professional",
    emoji: "🚨",
    bg: "#FEE2E2",
    color: "#991B1B",
    border: "#FECACA",
    desc: "This job requires a licensed professional — don't DIY this one.",
  },
};

export default function DiagnosisResult({ diagnosis }: { diagnosis: Diagnosis }) {
  const danger = DANGER_CONFIG[diagnosis.dangerLevel] ?? DANGER_CONFIG.medium;

  return (
    <div className="flex flex-col pb-4">

      {/* Problem name + badge — no card, just flat section */}
      <div className="px-5 pt-2 pb-5">
        <h2 className="text-3xl font-bold text-stone-900 leading-tight mb-3">
          {diagnosis.problemName}
        </h2>
        {/* Danger badge pill */}
        <div
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold text-base border"
          style={{ background: danger.bg, color: danger.color, borderColor: danger.border }}
        >
          <span>{danger.emoji}</span>
          <span>{danger.label}</span>
        </div>
      </div>

      {/* Danger banner — full-bleed color strip */}
      <div
        className="mx-4 rounded-2xl px-5 py-4 mb-1 border"
        style={{ background: danger.bg, borderColor: danger.border }}
      >
        <p className="font-semibold text-lg leading-snug" style={{ color: danger.color }}>
          {danger.desc}
        </p>
      </div>

      {/* Explanation */}
      <p className="section-label">What&apos;s happening</p>
      <div className="mx-4 bg-white rounded-2xl px-5 py-4">
        <p className="text-stone-700 text-lg leading-relaxed">{diagnosis.explanation}</p>
      </div>

      {/* Quick facts */}
      <p className="section-label">Quick facts</p>
      <div className="grid grid-cols-2 gap-3 mx-4">
        <div className="bg-white rounded-2xl px-4 py-4 flex flex-col items-center gap-1">
          <span className="text-3xl">⏱️</span>
          <span className="text-xs font-semibold text-stone-400 uppercase tracking-wide">Time</span>
          <span className="text-base font-bold text-stone-800 text-center leading-tight">
            {diagnosis.timeEstimate}
          </span>
        </div>
        <div className="bg-white rounded-2xl px-4 py-4 flex flex-col items-center gap-1">
          <span className="text-3xl">🛒</span>
          <span className="text-xs font-semibold text-stone-400 uppercase tracking-wide">Parts</span>
          <span className="text-base font-bold text-stone-800 text-center leading-tight">
            {diagnosis.parts.length === 0
              ? "None needed"
              : `${diagnosis.parts.length} item${diagnosis.parts.length !== 1 ? "s" : ""}`}
          </span>
        </div>
      </div>

      {/* Steps */}
      <p className="section-label">How to fix it</p>
      <div className="mx-4 bg-white rounded-2xl overflow-hidden">
        {diagnosis.steps.map((step, i) => (
          <div key={i}>
            <div className="flex gap-4 px-5 py-4 items-start">
              <span
                className="flex-shrink-0 w-8 h-8 rounded-full bg-orange-600 text-white
                           flex items-center justify-center font-bold text-sm mt-0.5"
              >
                {i + 1}
              </span>
              <p className="text-stone-700 text-lg leading-relaxed flex-1">
                {step.replace(/^Step\s*\d+[:.]\s*/i, "")}
              </p>
            </div>
            {i < diagnosis.steps.length - 1 && (
              <div className="border-b border-stone-100 ml-[68px]" />
            )}
          </div>
        ))}
      </div>

      {/* Parts */}
      {diagnosis.parts.length > 0 && (
        <>
          <p className="section-label">Parts & costs</p>
          <div className="mx-4 bg-white rounded-2xl overflow-hidden">
            <p className="px-5 pt-3 pb-1 text-sm text-stone-400">
              Prices are estimates — your local store may vary.
            </p>
            {diagnosis.parts.map((part, i) => (
              <div key={i}>
                <div className="flex justify-between items-center px-5 py-4">
                  <span className="text-stone-800 text-lg font-medium flex-1 pr-4">
                    {part.name}
                  </span>
                  <span className="text-orange-700 font-bold text-lg flex-shrink-0">
                    {part.estimatedCost}
                  </span>
                </div>
                {i < diagnosis.parts.length - 1 && (
                  <div className="border-b border-stone-100 mx-5" />
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Tips */}
      {diagnosis.tips.length > 0 && (
        <>
          <p className="section-label">Helpful tips</p>
          <div className="mx-4 bg-white rounded-2xl overflow-hidden">
            {diagnosis.tips.map((tip, i) => (
              <div key={i}>
                <div className="flex gap-4 px-5 py-4 items-start">
                  <span className="text-2xl flex-shrink-0">💡</span>
                  <p className="text-stone-700 text-lg leading-relaxed">{tip}</p>
                </div>
                {i < diagnosis.tips.length - 1 && (
                  <div className="border-b border-stone-100 ml-[68px]" />
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* When to call a pro */}
      <p className="section-label">When to call a professional</p>
      <div className="mx-4 bg-blue-50 border border-blue-100 rounded-2xl px-5 py-4">
        <p className="text-blue-900 text-lg leading-relaxed">{diagnosis.whenToCallPro}</p>
      </div>

    </div>
  );
}
