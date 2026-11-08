"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type DisplayMessage = {
  id: string;
  body: string;
  createdAt: string;
  senderName: string;
  isOwnMessage: boolean;
  isFromAdmin: boolean;
};

export default function OrderMessages({
  orderId,
  userId,
  messages,
}: {
  orderId: string;
  userId: string;
  messages: DisplayMessage[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError("");

    const supabase = createClient();
    const { error: insertError } = await supabase
      .from("order_messages")
      .insert({ order_id: orderId, sender_id: userId, body: body.trim() });

    if (insertError) {
      setError(insertError.message);
      setSending(false);
      return;
    }

    setBody("");
    setSending(false);
    router.refresh();
  }

  return (
    <div>
      <div className="space-y-3">
        {messages.length === 0 && (
          <p className="text-sm text-white/50">No messages yet.</p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[80%] rounded-xl p-3 text-sm ${
              m.isOwnMessage
                ? "ml-auto bg-brand-blue-500/20 text-white"
                : "card-surface text-white/85"
            }`}
          >
            <p className="text-xs font-semibold text-white/60">
              {m.senderName} {m.isFromAdmin && "(Studio)"}
            </p>
            <p className="mt-1">{m.body}</p>
            <p className="mt-1 text-[10px] text-white/40">{new Date(m.createdAt).toLocaleString()}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a message…"
          maxLength={2000}
          className="flex-1 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        <button
          type="submit"
          disabled={sending || !body.trim()}
          className="rounded-lg bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          Send
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  );
}
