"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ACADEMIC_LEVELS,
  ACADEMIC_LEVEL_LABELS,
  REFERENCING_STYLES,
  type AcademicLevel,
  type ReferencingStyle,
  type ResearchProject,
} from "@/lib/research";

export default function ResearchProjectForm({ project }: { project?: ResearchProject }) {
  const router = useRouter();
  const isEditing = Boolean(project);

  const [title, setTitle] = useState(project?.title ?? "");
  const [topic, setTopic] = useState(project?.topic ?? "");
  const [assignmentQuestion, setAssignmentQuestion] = useState(project?.assignment_question ?? "");
  const [subject, setSubject] = useState(project?.subject ?? "");
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel | "">(project?.academic_level ?? "");
  const [objectives, setObjectives] = useState(project?.objectives ?? "");
  const [requiredWordCount, setRequiredWordCount] = useState(project?.required_word_count?.toString() ?? "");
  const [requiredPageCount, setRequiredPageCount] = useState(project?.required_page_count?.toString() ?? "");
  const [formattingInstructions, setFormattingInstructions] = useState(project?.formatting_instructions ?? "");
  const [referencingStyle, setReferencingStyle] = useState<ReferencingStyle | "">(project?.referencing_style ?? "");
  const [lecturerInstructions, setLecturerInstructions] = useState(project?.lecturer_instructions ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim() || topic.trim();
    if (!trimmedTitle) {
      setError("Give this project a title or topic first.");
      return;
    }
    setSaving(true);
    setError("");

    const fields = {
      title: trimmedTitle,
      topic: topic.trim() || null,
      assignment_question: assignmentQuestion.trim() || null,
      subject: subject.trim() || null,
      academic_level: academicLevel || null,
      objectives: objectives.trim() || null,
      required_word_count: requiredWordCount ? Number(requiredWordCount) : null,
      required_page_count: requiredPageCount ? Number(requiredPageCount) : null,
      formatting_instructions: formattingInstructions.trim() || null,
      referencing_style: referencingStyle || null,
      lecturer_instructions: lecturerInstructions.trim() || null,
    };

    const supabase = createClient();

    if (isEditing && project) {
      const { error: updateError } = await supabase.from("research_projects").update(fields).eq("id", project.id);
      if (updateError) { setError(updateError.message); setSaving(false); return; }
      router.push(`/learning/research/${project.id}`);
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) { setError("Your session expired — please log in again."); setSaving(false); return; }

      const { data: created, error: insertError } = await supabase
        .from("research_projects")
        .insert({ customer_id: user.id, ...fields })
        .select("id")
        .single();
      if (insertError || !created) { setError(insertError?.message ?? "Could not create project."); setSaving(false); return; }
      router.push(`/learning/research/${created.id}`);
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card-surface mt-6 space-y-4 rounded-2xl p-6">
      <div>
        <label htmlFor="title" className="text-sm font-medium text-white/80">Title</label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Leave blank to use your topic as the title"
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="topic" className="text-sm font-medium text-white/80">Research topic</label>
          <input
            id="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
        <div>
          <label htmlFor="subject" className="text-sm font-medium text-white/80">Subject</label>
          <input
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
      </div>

      <div>
        <label htmlFor="assignmentQuestion" className="text-sm font-medium text-white/80">Assignment question</label>
        <textarea
          id="assignmentQuestion"
          value={assignmentQuestion}
          onChange={(e) => setAssignmentQuestion(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="academicLevel" className="text-sm font-medium text-white/80">Academic level</label>
          <select
            id="academicLevel"
            value={academicLevel}
            onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel | "")}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="">Select one</option>
            {ACADEMIC_LEVELS.map((level) => (
              <option key={level} value={level}>{ACADEMIC_LEVEL_LABELS[level]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="referencingStyle" className="text-sm font-medium text-white/80">Referencing style</label>
          <select
            id="referencingStyle"
            value={referencingStyle}
            onChange={(e) => setReferencingStyle(e.target.value as ReferencingStyle | "")}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="">Select one</option>
            {REFERENCING_STYLES.map((style) => (
              <option key={style} value={style}>{style}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="objectives" className="text-sm font-medium text-white/80">Research objectives</label>
        <textarea
          id="objectives"
          value={objectives}
          onChange={(e) => setObjectives(e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wordCount" className="text-sm font-medium text-white/80">Required word count</label>
          <input
            id="wordCount"
            type="number"
            min="0"
            value={requiredWordCount}
            onChange={(e) => setRequiredWordCount(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
        <div>
          <label htmlFor="pageCount" className="text-sm font-medium text-white/80">Required page count</label>
          <input
            id="pageCount"
            type="number"
            min="0"
            value={requiredPageCount}
            onChange={(e) => setRequiredPageCount(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
        </div>
      </div>

      <div>
        <label htmlFor="formattingInstructions" className="text-sm font-medium text-white/80">Formatting instructions</label>
        <textarea
          id="formattingInstructions"
          value={formattingInstructions}
          onChange={(e) => setFormattingInstructions(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      <div>
        <label htmlFor="lecturerInstructions" className="text-sm font-medium text-white/80">Lecturer&apos;s instructions</label>
        <textarea
          id="lecturerInstructions"
          value={lecturerInstructions}
          onChange={(e) => setLecturerInstructions(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
        />
      </div>

      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {saving ? "Saving…" : isEditing ? "Save changes" : "Create project"}
      </button>
    </form>
  );
}
