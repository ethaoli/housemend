"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface Props {
  onAuth: () => void;
}

export default function AuthForm({ onAuth }: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function switchMode() {
    setMode((m) => (m === "login" ? "signup" : "login"));
    setError(null);
    setInfo(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        // If session returned immediately, email confirmation is disabled — log them in
        if (data.session) {
          onAuth();
        } else {
          setInfo("Check your email for a confirmation link, then sign in.");
          setMode("login");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuth();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="flex flex-col min-h-dvh px-6"
      style={{ background: "#FFF8F0", justifyContent: "center" }}
    >
      {/* Logo */}
      <div className="text-center mb-10">
        <div
          className="w-20 h-20 rounded-[22px] flex items-center justify-center mx-auto mb-4 shadow-lg"
          style={{ background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)" }}
        >
          <span className="text-4xl">🏠</span>
        </div>
        <h1 className="text-3xl font-bold text-stone-900 tracking-tight">HouseMend</h1>
        <p className="text-stone-500 mt-1 text-lg">Your home repair helper</p>
      </div>

      {/* Form */}
      <div className="w-full max-w-sm mx-auto flex flex-col gap-4">
        <h2 className="text-xl font-bold text-stone-800 text-center mb-1">
          {mode === "login" ? "Welcome back" : "Create an account"}
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            required
            autoComplete="email"
            autoCapitalize="none"
            inputMode="email"
            className="w-full bg-white border border-stone-200 rounded-2xl px-5 text-lg
                       text-stone-800 placeholder-stone-400 outline-none"
            style={{ height: "56px" }}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "signup" ? "Password (min. 6 characters)" : "Password"}
            required
            minLength={6}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            className="w-full bg-white border border-stone-200 rounded-2xl px-5 text-lg
                       text-stone-800 placeholder-stone-400 outline-none"
            style={{ height: "56px" }}
          />

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
              <p className="text-red-700 text-base leading-snug">{error}</p>
            </div>
          )}

          {info && (
            <div className="bg-green-50 border border-green-200 rounded-2xl px-4 py-3">
              <p className="text-green-700 text-base leading-snug">{info}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary mt-1"
          >
            {loading ? (
              <span className="inline-block w-6 h-6 border-[3px] border-white border-t-transparent rounded-full animate-spin" />
            ) : mode === "login" ? (
              "Sign In"
            ) : (
              "Create Account"
            )}
          </button>
        </form>

        {/* Mode toggle */}
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={switchMode}
            className="text-orange-600 text-lg font-semibold"
            style={{ minHeight: "44px" }}
          >
            {mode === "login"
              ? "Don't have an account? Sign up"
              : "Already have an account? Sign in"}
          </button>
        </div>
      </div>

      {/* Bottom safe area */}
      <div style={{ paddingBottom: "env(safe-area-inset-bottom)" }} />
    </div>
  );
}
