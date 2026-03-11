"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface Props {
  diagnosisId: string;
  accessToken: string;
}

export default function ConversationThread({ diagnosisId, accessToken }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    loadMessages();
  }, [diagnosisId]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading]);

  async function loadMessages() {
    const { data } = await supabase
      .from("messages")
      .select("id, role, content, created_at")
      .eq("diagnosis_id", diagnosisId)
      .order("created_at", { ascending: true });

    if (data) setMessages(data as Message[]);
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setError(null);
    setLoading(true);

    // Optimistic user bubble
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: "user", content: text, created_at: new Date().toISOString() },
    ]);

    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ diagnosisId, message: text }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");

      // Replace temp + add assistant reply
      await loadMessages();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(text);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex flex-col">
      <p className="section-label">Ask a follow-up question</p>

      {/* Message list */}
      {messages.length > 0 && (
        <div className="px-4 flex flex-col gap-3 mb-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[82%] px-4 py-3 text-base leading-relaxed ${
                  msg.role === "user"
                    ? "rounded-2xl rounded-br-sm text-white"
                    : "rounded-2xl rounded-bl-sm bg-white border border-stone-200 text-stone-800"
                }`}
                style={
                  msg.role === "user"
                    ? { background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)" }
                    : {}
                }
              >
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-5 py-4">
                <div className="flex gap-1.5 items-center">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="w-2 h-2 bg-stone-400 rounded-full animate-bounce"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mx-4 mb-3 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Input row */}
      <div className="mx-4 flex gap-2 items-end">
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything about this repair..."
          rows={2}
          className="flex-1 bg-white border border-stone-200 rounded-2xl px-4 py-3
                     text-base text-stone-800 placeholder-stone-400 outline-none
                     resize-none leading-relaxed"
          style={{ fontSize: "1rem" }}
        />
        <button
          type="button"
          onClick={() => handleSend()}
          disabled={!input.trim() || loading}
          aria-label="Send"
          className="flex-shrink-0 rounded-2xl flex items-center justify-center
                     text-white disabled:opacity-40"
          style={{
            width: "48px",
            height: "48px",
            minHeight: "48px",
            background: "linear-gradient(135deg, #EA580C 0%, #C2410C 100%)",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 19V5M5 12l7-7 7 7" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Bottom spacer */}
      <div style={{ height: "calc(env(safe-area-inset-bottom) + 24px)" }} />
    </div>
  );
}
