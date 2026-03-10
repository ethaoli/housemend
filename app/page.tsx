"use client";

import { useState, useRef } from "react";
import PhotoUpload from "@/components/PhotoUpload";
import DiagnosisResult from "@/components/DiagnosisResult";
import type { Diagnosis } from "@/app/api/diagnose/route";

const LOADING_MESSAGES = [
  "Looking at your problem...",
  "Checking repair guides...",
  "Finding the easiest fix...",
  "Almost there...",
];

type Screen = "form" | "loading" | "results";

export default function Home() {
  const [photo, setPhoto] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [screen, setScreen] = useState<Screen>("form");
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const canSubmit = !!(photo || description.trim());

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setScreen("loading");
    setLoadingMsg(LOADING_MESSAGES[0]);

    let msgIndex = 0;
    intervalRef.current = setInterval(() => {
      msgIndex = (msgIndex + 1) % LOADING_MESSAGES.length;
      setLoadingMsg(LOADING_MESSAGES[msgIndex]);
    }, 2800);

    try {
      const formData = new FormData();
      if (photo) formData.append("image", photo);
      if (description.trim()) formData.append("description", description.trim());

      const res = await fetch("/api/diagnose", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Something went wrong.");

      setDiagnosis(data as Diagnosis);
      setScreen("results");
      topRef.current?.scrollIntoView({ behavior: "instant" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setScreen("form");
    } finally {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
  }

  function handleReset() {
    setDiagnosis(null);
    setPhoto(null);
    setDescription("");
    setError(null);
    setScreen("form");
    topRef.current?.scrollIntoView({ behavior: "instant" });
  }

  return (
    <div
      className="flex flex-col scroll-area"
      style={{ minHeight: "100dvh", background: "#FFF8F0" }}
    >
      <div ref={topRef} />

      {/* ── NATIVE-STYLE HEADER ── */}
      <header
        className="flex items-center gap-3 px-5 border-b border-stone-200/70 flex-shrink-0"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 12px)",
          paddingBottom: "12px",
          background: "rgba(255,248,240,0.92)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 10,
        }}
      >
        <span className="text-3xl leading-none">🏠</span>
        <span className="text-xl font-bold text-stone-900 tracking-tight">HouseMend</span>
      </header>

      {/* ── FORM SCREEN ── */}
      {screen === "form" && (
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {/* Hero */}
          <div className="px-5 pt-6 pb-5">
            <h2 className="text-3xl font-bold text-stone-900 leading-tight tracking-tight">
              What&apos;s broken?
            </h2>
            <p className="text-lg text-stone-500 mt-1 leading-snug">
              Snap a photo or describe the problem.
            </p>
          </div>

          {/* Camera-first photo upload */}
          <PhotoUpload file={photo} onFileSelect={setPhoto} />

          {/* "or describe it" divider */}
          <div className="flex items-center gap-3 px-5 mt-5 mb-4">
            <div className="flex-1 h-px bg-stone-200" />
            <span className="text-sm font-semibold text-stone-400 uppercase tracking-wider">
              {photo ? "add more detail" : "or describe it"}
            </span>
            <div className="flex-1 h-px bg-stone-200" />
          </div>

          {/* Description input — flat, no card */}
          <div className="px-4">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                photo
                  ? "Add any extra details about the problem..."
                  : "For example: My kitchen faucet won't stop dripping, even when fully off..."
              }
              rows={4}
              className="w-full rounded-2xl bg-white border border-stone-200 p-4
                         text-lg text-stone-800 placeholder-stone-400
                         outline-none resize-none leading-relaxed"
              style={{ fontSize: "1.05rem" }}
            />
          </div>

          {/* Error */}
          {error && (
            <div className="mx-4 mt-4 bg-red-50 border border-red-200 rounded-2xl px-5 py-4">
              <p className="text-red-800 font-semibold text-base">Something went wrong</p>
              <p className="text-red-700 text-base mt-1">{error}</p>
            </div>
          )}

          {/* Spacer so content isn't hidden behind sticky button */}
          <div className="flex-1" style={{ minHeight: "24px" }} />

          {/* Sticky bottom CTA */}
          <div
            className="px-4 pt-3 flex-shrink-0"
            style={{
              paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)",
              position: "sticky",
              bottom: 0,
              background: "rgba(255,248,240,0.95)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              borderTop: "1px solid rgba(0,0,0,0.06)",
            }}
          >
            <button
              type="submit"
              disabled={!canSubmit}
              className="btn-primary shadow-xl"
            >
              <span className="text-2xl">🔍</span>
              <span>Diagnose My Problem</span>
            </button>
            {!canSubmit && (
              <p className="text-center text-stone-400 text-sm mt-3">
                Add a photo or description above to continue
              </p>
            )}
          </div>
        </form>
      )}

      {/* ── LOADING SCREEN ── */}
      {screen === "loading" && (
        <div className="flex flex-col items-center justify-center flex-1 px-8 text-center">
          {/* Pulsing house icon */}
          <div className="relative mb-8">
            <div
              className="w-24 h-24 rounded-full bg-orange-100 flex items-center justify-center animate-pulse"
            >
              <span className="text-5xl">🏠</span>
            </div>
            <div
              className="absolute -bottom-1 -right-1 w-8 h-8 border-4 border-orange-500
                         border-t-transparent rounded-full animate-spin bg-transparent"
            />
          </div>
          <h3 className="text-2xl font-bold text-stone-800 mb-2">{loadingMsg}</h3>
          <p className="text-stone-400 text-lg">This takes about 10 seconds</p>
        </div>
      )}

      {/* ── RESULTS SCREEN ── */}
      {screen === "results" && diagnosis && (
        <div className="flex flex-col flex-1">
          {/* Back button — native-style */}
          <button
            onClick={handleReset}
            className="flex items-center gap-1 px-4 py-3 text-orange-600 font-semibold text-lg
                       self-start"
            style={{ minHeight: "44px" }}
          >
            <span className="text-xl leading-none">‹</span>
            <span>New Problem</span>
          </button>

          {/* Result content */}
          <DiagnosisResult diagnosis={diagnosis} />

          {/* Bottom CTA */}
          <div
            className="px-4 pt-4"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}
          >
            <button
              onClick={handleReset}
              className="w-full bg-stone-100 text-stone-700 font-bold rounded-2xl
                         flex items-center justify-center gap-2"
              style={{ fontSize: "1.1rem", padding: "16px 24px", minHeight: "56px" }}
            >
              <span>🔄</span>
              <span>Check Another Problem</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
