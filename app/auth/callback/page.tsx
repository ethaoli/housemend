"use client";

import { useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

function CallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const code = searchParams.get("code");

    async function exchange() {
      if (code) {
        // Exchange the one-time code for a persisted session
        await supabase.auth.exchangeCodeForSession(code);
      }
      // Always redirect home — supabase.auth listeners in page.tsx pick up the new session
      router.replace("/");
    }

    exchange();
  }, [searchParams, router]);

  return (
    <div
      className="flex flex-col items-center justify-center min-h-dvh gap-6"
      style={{ background: "#FFF8F0" }}
    >
      <div
        className="w-20 h-20 rounded-[22px] flex items-center justify-center shadow-lg"
        style={{ background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)" }}
      >
        <span className="text-4xl">🏠</span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-stone-600 text-lg font-medium">Signing you in…</p>
      </div>
    </div>
  );
}

// useSearchParams requires a Suspense boundary in Next.js App Router
export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div
          className="flex items-center justify-center min-h-dvh"
          style={{ background: "#FFF8F0" }}
        >
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
