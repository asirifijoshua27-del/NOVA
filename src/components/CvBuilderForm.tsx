"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AiTask } from "@/lib/ai";
import AiAssistButton from "@/components/AiAssistButton";

type Experience = { title: string; company: string; dates: string; bullets: string };
type Education = { qualification: string; institution: string; year: string };

function emptyExperience(): Experience {
  return { title: "", company: "", dates: "", bullets: "" };
}
function emptyEducation(): Education {
  return { qualification: "", institution: "", year: "" };
}

export default function CvBuilderForm({
  cost,
  balance,
  aiEnabled,
}: {
  cost: number;
  balance: number;
  aiEnabled: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [summary, setSummary] = useState("");
  const [experience, setExperience] = useState<Experience[]>([emptyExperience()]);
  const [education, setEducation] = useState<Education[]>([emptyEducation()]);
  const [skills, setSkills] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);

  const canAfford = balance >= cost;

  function updateExperience(i: number, patch: Partial<Experience>) {
    setExperience((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  }
  function updateEducation(i: number, patch: Partial<Education>) {
    setEducation((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setDocumentUrl(null);
    if (!fullName.trim()) {
      setError("Add your full name first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/generation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceKey: "cv_builder",
          cvData: {
            fullName,
            email,
            phone,
            location,
            targetRole,
            summary,
            experience: experience
              .filter((e) => e.title.trim() || e.company.trim())
              .map((e) => ({ ...e, bullets: e.bullets.split("\n").map((b) => b.trim()).filter(Boolean) })),
            education: education.filter((e) => e.qualification.trim() || e.institution.trim()),
            skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not generate your CV.");
      setDocumentUrl(json.documentUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400";

  return (
    <form onSubmit={handleSubmit} className="card-surface mt-6 space-y-6 rounded-2xl p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" value={fullName} onChange={setFullName} required inputClass={inputClass} />
        <Field label="Target role (optional)" value={targetRole} onChange={setTargetRole} inputClass={inputClass} placeholder="e.g. Accountant" />
        <Field label="Email" value={email} onChange={setEmail} inputClass={inputClass} />
        <Field label="Phone" value={phone} onChange={setPhone} inputClass={inputClass} />
        <Field label="Location" value={location} onChange={setLocation} inputClass={inputClass} placeholder="e.g. Accra, Ghana" />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-white/80">Professional summary</label>
          {aiEnabled && (
            <AiAssistButton
              task={"cv-summary" as AiTask}
              label="✨ Polish this"
              getInput={() => `Target role: ${targetRole}. My notes: ${summary}`}
              onResult={setSummary}
            />
          )}
        </div>
        <textarea
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={3}
          placeholder="Jot down a few rough notes about your background — click “Polish this” to turn it into a professional summary."
          className={inputClass}
        />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white/80">Experience</h3>
          <button
            type="button"
            onClick={() => setExperience((prev) => [...prev, emptyExperience()])}
            className="text-xs font-semibold text-brand-blue-400 hover:underline"
          >
            + Add another role
          </button>
        </div>
        <div className="mt-3 space-y-4">
          {experience.map((exp, i) => (
            <div key={i} className="rounded-xl border border-white/10 p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Job title" value={exp.title} onChange={(v) => updateExperience(i, { title: v })} inputClass={inputClass} />
                <Field label="Company" value={exp.company} onChange={(v) => updateExperience(i, { company: v })} inputClass={inputClass} />
                <Field label="Dates" value={exp.dates} onChange={(v) => updateExperience(i, { dates: v })} placeholder="e.g. 2022 - Present" inputClass={inputClass} />
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-white/60">What did you do? (one note per line, or a quick summary)</label>
                  {aiEnabled && (
                    <AiAssistButton
                      task={"cv-bullets" as AiTask}
                      label="✨ Turn into bullet points"
                      getInput={() => `Job title: ${exp.title}. Company: ${exp.company}. My notes: ${exp.bullets}`}
                      onResult={(text) => updateExperience(i, { bullets: text })}
                    />
                  )}
                </div>
                <textarea
                  value={exp.bullets}
                  onChange={(e) => updateExperience(i, { bullets: e.target.value })}
                  rows={3}
                  className={inputClass}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white/80">Education</h3>
          <button
            type="button"
            onClick={() => setEducation((prev) => [...prev, emptyEducation()])}
            className="text-xs font-semibold text-brand-blue-400 hover:underline"
          >
            + Add another
          </button>
        </div>
        <div className="mt-3 space-y-3">
          {education.map((edu, i) => (
            <div key={i} className="grid gap-3 sm:grid-cols-3">
              <Field label="Qualification" value={edu.qualification} onChange={(v) => updateEducation(i, { qualification: v })} inputClass={inputClass} />
              <Field label="Institution" value={edu.institution} onChange={(v) => updateEducation(i, { institution: v })} inputClass={inputClass} />
              <Field label="Year" value={edu.year} onChange={(v) => updateEducation(i, { year: v })} inputClass={inputClass} />
            </div>
          ))}
        </div>
      </div>

      <Field label="Skills (comma-separated)" value={skills} onChange={setSkills} inputClass={inputClass} placeholder="e.g. Excel, Customer Service, QuickBooks" />

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
        <span className="text-white/60">
          Balance: <strong className="text-white">{balance}</strong> → after: <strong className="text-white">{Math.max(balance - cost, 0)}</strong>
        </span>
      </div>

      <button
        type="submit"
        disabled={submitting || !canAfford}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Generating…" : `Generate CV (.docx) for ${cost} credits`}
      </button>

      {documentUrl && (
        <a
          href={documentUrl}
          className="block rounded-full border border-emerald-400/40 bg-emerald-500/10 px-6 py-3 text-center text-sm font-semibold text-emerald-300"
        >
          Download your CV →
        </a>
      )}
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  inputClass,
  required,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputClass: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs text-white/60">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className={inputClass}
      />
    </div>
  );
}
