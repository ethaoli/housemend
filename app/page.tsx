"use client";

import { useState, useEffect, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AuthForm from "@/components/AuthForm";
import PhotoUpload from "@/components/PhotoUpload";
import DiagnosisResult from "@/components/DiagnosisResult";
import ConversationThread from "@/components/ConversationThread";
import type { Diagnosis } from "@/app/api/diagnose/route";

const MAX_DAILY = 10;

const LOADING_MESSAGES = [
  "Looking at your problem...",
  "Checking repair guides...",
  "Finding the easiest fix...",
  "Almost there...",
];

type Screen = "form" | "loading" | "result";

interface RecentDiagnosis {
  id: string;
  created_at: string;
  diagnosis: Diagnosis;
}

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const DANGER_DOT: Record<string, string> = {
  low: "#16A34A",
  medium: "#D97706",
  high: "#EA580C",
  call_pro: "#DC2626",
};

export default function Home() {
  // Auth
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Usage
  const [usedToday, setUsedToday] = useState(0);

  // Form
  const [photo, setPhoto] = useState<File | null>(null);
  const [description, setDescription] = useState("");

  // Screen flow
  const [screen, setScreen] = useState<Screen>("form");
  const [loadingMsg, setLoadingMsg] = useState(LOADING_MESSAGES[0]);

  // Result
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);

  // Recent
  const [recent, setRecent] = useState<RecentDiagnosis[]>([]);

  // Misc
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  // ── Auth listener ─────────────────────────────────────────
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
      if (session) {
        fetchUsage();
        fetchRecent();
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setSession(session);
      if (session) {
        fetchUsage();
        fetchRecent();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // ── Data fetchers ─────────────────────────────────────────
  async function fetchUsage() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const { count } = await supabase
      .from("diagnoses")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startOfDay.toISOString())
      .neq("status", "failed");
    setUsedToday(count ?? 0);
  }

  async function fetchRecent() {
    const { data } = await supabase
      .from("diagnoses")
      .select("id, created_at, diagnosis")
      .eq("status", "complete")
      .order("created_at", { ascending: false })
      .limit(4);
    if (data) setRecent(data as RecentDiagnosis[]);
  }

  // ── Submit diagnosis ──────────────────────────────────────
  const remaining = MAX_DAILY - usedToday;
  const canSubmit = !!description.trim();
  const rateLimited = remaining <= 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || rateLimited || !session) return;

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
      formData.append("description", description.trim());
      if (photo) formData.append("image", photo);

      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");

      setDiagnosis(data.diagnosis as Diagnosis);
      setDiagnosisId(data.diagnosisId as string);
      setScreen("result");
      fetchUsage();
      fetchRecent();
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
    setDiagnosisId(null);
    setPhoto(null);
    setDescription("");
    setError(null);
    setScreen("form");
    topRef.current?.scrollIntoView({ behavior: "instant" });
  }

  function loadPast(item: RecentDiagnosis) {
    setDiagnosis(item.diagnosis);
    setDiagnosisId(item.id);
    setScreen("result");
    topRef.current?.scrollIntoView({ behavior: "instant" });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSession(null);
    handleReset();
    setRecent([]);
    setUsedToday(0);
  }

  // ── Render gates ──────────────────────────────────────────
  if (authLoading) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-dvh"
        style={{ background: "#FFF8F0" }}
      >
        <div
          className="w-16 h-16 rounded-[18px] flex items-center justify-center mb-4 shadow-md"
          style={{ background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)" }}
        >
          <span className="text-3xl">🏠</span>
        </div>
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mt-4" />
      </div>
    );
  }

  if (!session) {
    return <AuthForm onAuth={() => { fetchUsage(); fetchRecent(); }} />;
  }

  // ── Usage badge color ────────────────────────────────────
  const badgeColor = remaining <= 3 ? "#DC2626" : remaining <= 6 ? "#D97706" : "#16A34A";

  return (
    <div className="flex flex-col scroll-area" style={{ minHeight: "100dvh", background: "#FFF8F0" }}>
      <div ref={topRef} />

      {/* ── HEADER ─────────────────────────────────────────── */}
      <header
        className="flex items-center justify-between gap-3 px-5 border-b border-stone-200/60 flex-shrink-0"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 12px)",
          paddingBottom: "12px",
          background: "rgba(255,248,240,0.94)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          position: "sticky",
          top: 0,
          zIndex: 10,
        }}
      >
        <div className="flex items-center gap-2">
          <span className="text-3xl leading-none">🏠</span>
          <span className="text-xl font-bold text-stone-900 tracking-tight">HouseMend</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Usage badge */}
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-bold"
            style={{ color: badgeColor, borderColor: badgeColor, background: `${badgeColor}18` }}
          >
            <span>{remaining}</span>
            <span className="font-medium opacity-80">left today</span>
          </div>

          {/* Sign out */}
          <button
            onClick={handleSignOut}
            className="text-stone-400 text-sm font-medium px-2"
            style={{ minHeight: "36px" }}
          >
            Sign out
          </button>
        </div>
      </header>

      {/* ══ FORM SCREEN ════════════════════════════════════════ */}
      {screen === "form" && (
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {/* Hero */}
          <div className="px-5 pt-6 pb-4">
            <h2 className="text-3xl font-bold text-stone-900 leading-tight tracking-tight">
              What&apos;s the problem?
            </h2>
            <p className="text-lg text-stone-500 mt-1 leading-snug">
              Describe it below — photo is optional.
            </p>
          </div>

          {/* Description — REQUIRED */}
          <div className="px-4">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-sm font-bold text-stone-600 uppercase tracking-wide">
                Description
              </span>
              <span className="text-sm font-semibold text-orange-600">Required</span>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: My kitchen faucet won't stop dripping, even when I turn it fully off. It's been like this for a week..."
              rows={5}
              className="w-full rounded-2xl bg-white border-2 border-stone-200 p-4
                         text-lg text-stone-800 placeholder-stone-400 outline-none
                         resize-none leading-relaxed"
              style={{ fontSize: "1.05rem" }}
              onFocus={(e) => (e.target.style.borderColor = "#EA580C")}
              onBlur={(e) => (e.target.style.borderColor = "#e7e5e4")}
            />
          </div>

          {/* Photo — OPTIONAL */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-3 px-5">
              <span className="text-sm font-bold text-stone-600 uppercase tracking-wide">
                Photo
              </span>
              <span className="text-sm font-medium text-stone-400">Optional — helps a lot</span>
            </div>
            <PhotoUpload file={photo} onFileSelect={setPhoto} />
          </div>

          {/* Rate limit warning */}
          {rateLimited && (
            <div className="mx-4 mt-5 bg-red-50 border border-red-200 rounded-2xl px-5 py-4">
              <p className="text-red-800 font-bold text-base">Daily limit reached</p>
              <p className="text-red-700 text-sm mt-1">
                You&apos;ve used all {MAX_DAILY} diagnoses for today. Come back tomorrow!
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mx-4 mt-4 bg-red-50 border border-red-200 rounded-2xl px-5 py-4">
              <p className="text-red-800 font-semibold text-base">Something went wrong</p>
              <p className="text-red-700 text-sm mt-1">{error}</p>
            </div>
          )}

          {/* Recent diagnoses */}
          {recent.length > 0 && (
            <div className="mt-6">
              <p className="section-label">Recent diagnoses</p>
              <div className="mx-4 bg-white rounded-2xl overflow-hidden">
                {recent.map((item, i) => (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => loadPast(item)}
                      className="w-full flex items-center gap-4 px-5 py-4 text-left"
                      style={{ minHeight: "60px" }}
                    >
                      <span
                        className="flex-shrink-0 w-2.5 h-2.5 rounded-full"
                        style={{ background: DANGER_DOT[item.diagnosis?.dangerLevel] ?? "#999" }}
                      />
                      <span className="flex-1 text-stone-800 font-medium text-base truncate">
                        {item.diagnosis?.problemName ?? "Unnamed"}
                      </span>
                      <span className="flex-shrink-0 text-stone-400 text-sm">
                        {timeAgo(item.created_at)}
                      </span>
                      <span className="text-stone-300 text-lg">›</span>
                    </button>
                    {i < recent.length - 1 && (
                      <div className="border-b border-stone-100 ml-[52px]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1" style={{ minHeight: "24px" }} />

          {/* Sticky submit button */}
          <div
            className="px-4 pt-3 flex-shrink-0"
            style={{
              paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)",
              position: "sticky",
              bottom: 0,
              background: "rgba(255,248,240,0.96)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              borderTop: "1px solid rgba(0,0,0,0.06)",
            }}
          >
            <button
              type="submit"
              disabled={!canSubmit || rateLimited}
              className="btn-primary shadow-xl"
            >
              <span className="text-2xl">🔍</span>
              <span>
                {rateLimited
                  ? "No diagnoses left today"
                  : `Diagnose My Problem · ${remaining} left`}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* ══ LOADING SCREEN ═════════════════════════════════════ */}
      {screen === "loading" && (
        <div className="flex flex-col items-center justify-center flex-1 px-8 text-center">
          <div className="relative mb-8">
            <div className="w-24 h-24 rounded-full bg-orange-100 flex items-center justify-center">
              <span className="text-5xl animate-pulse">🏠</span>
            </div>
            <div
              className="absolute -bottom-1 -right-1 w-8 h-8 border-4 border-orange-500
                         border-t-transparent rounded-full animate-spin"
            />
          </div>
          <h3 className="text-2xl font-bold text-stone-800 mb-2">{loadingMsg}</h3>
          <p className="text-stone-400 text-lg">Usually takes 10–15 seconds</p>
        </div>
      )}

      {/* ══ RESULT SCREEN ══════════════════════════════════════ */}
      {screen === "result" && diagnosis && (
        <div className="flex flex-col flex-1">
          {/* Back */}
          <button
            onClick={handleReset}
            className="flex items-center gap-1 px-4 py-3 text-orange-600 font-semibold text-lg self-start"
            style={{ minHeight: "44px" }}
          >
            <span className="text-2xl leading-none">‹</span>
            <span>New Problem</span>
          </button>

          {/* Diagnosis */}
          <DiagnosisResult diagnosis={diagnosis} />

          {/* Conversation thread */}
          {diagnosisId && session && (
            <ConversationThread
              diagnosisId={diagnosisId}
              accessToken={session.access_token}
            />
          )}

          {/* Bottom CTA */}
          <div
            className="px-4 pt-2"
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
