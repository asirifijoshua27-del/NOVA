"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { divisions } from "@/lib/content";
import { createClient } from "@/lib/supabase/client";
import { uploadOrderFile, validateFile } from "@/lib/uploadOrderFile";
import AiAssistButton from "@/components/AiAssistButton";

export default function NewOrderForm({
  userId,
  defaultDivision,
  aiEnabled,
}: {
  userId: string;
  defaultDivision?: string;
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [division, setDivision] = useState(defaultDivision ?? divisions[0].slug);
  const [title, setTitle] = useState("");
  const [brief, setBrief] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleFilesChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    for (const file of selected) {
      const invalid = validateFile(file);
      if (invalid) {
        setError(invalid);
        e.target.value = "";
        return;
      }
    }
    setError("");
    setFiles(selected);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const supabase = createClient();
    const { data: order, error: insertError } = await supabase
      .from("orders")
      .insert({ customer_id: userId, division, title, brief })
      .select("id")
      .single();

    if (insertError || !order) {
      setError(insertError?.message ?? "Could not create the order.");
      setSubmitting(false);
      return;
    }

    for (const file of files) {
      const { error: uploadError } = await uploadOrderFile({
        orderId: order.id,
        uploaderId: userId,
        file,
        kind: "brief",
      });
      if (uploadError) {
        setError(`Order created, but "${file.name}" failed to upload: ${uploadError}`);
      }
    }

    router.push(`/dashboard/orders/${order.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface space-y-4 rounded-2xl p-6 sm:p-8">
      <div>
        <label htmlFor="division" className="text-sm font-medium text-white/80">Service</label>
        <select
          id="division"
          value={division}
          onChange={(e) => setDivision(e.target.value)}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        >
          {divisions.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="title" className="text-sm font-medium text-white/80">Order title</label>
        <input
          id="title"
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Church anniversary flyer"
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="brief" className="text-sm font-medium text-white/80">Brief</label>
          {aiEnabled && (
            <AiAssistButton
              task="expand-brief"
              getInput={() => {
                const divisionName = divisions.find((d) => d.slug === division)?.name ?? division;
                return `Division: ${divisionName}. Title: ${title}. Idea: ${brief}`;
              }}
              onResult={setBrief}
            />
          )}
        </div>
        <textarea
          id="brief"
          required
          rows={5}
          maxLength={4000}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder="Jot down a quick idea, or write the full brief yourself — deadlines, colours, text to include, etc."
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
        {aiEnabled && (
          <p className="mt-1 text-xs text-white/40">
            Type a quick idea above, then click &quot;Help me write this&quot; to expand it into a full brief.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="files" className="text-sm font-medium text-white/80">
          Attach reference files (optional)
        </label>
        <input
          id="files"
          type="file"
          multiple
          onChange={handleFilesChange}
          className="mt-1 w-full text-sm text-white/70 file:mr-3 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-white"
        />
        <p className="mt-1 text-xs text-white/40">Up to 10MB each — images, PDF, Word, video or zip.</p>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Submitting…" : "Submit Order"}
      </button>
    </form>
  );
}
