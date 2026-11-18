"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import LectureRetranscribeButton from "@/components/LectureRetranscribeButton";
import { DOCUMENT_STATUS_LABELS, type Course, type LectureRecording, type LectureStatus } from "@/lib/learning";

type SortOption = "newest" | "oldest" | "longest" | "shortest" | "name";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024 / 1024).toFixed(2)}GB`;
  return `${Math.round(bytes / 1024 / 1024)}MB`;
}

function formatDuration(totalSeconds: number): string {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export default function LectureLibrary({
  lectures,
  courses,
  usageBytes,
  storageLimitBytes,
}: {
  lectures: LectureRecording[];
  courses: Course[];
  usageBytes: number | null;
  storageLimitBytes: number;
}) {
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<LectureStatus | "">("");
  const [sort, setSort] = useState<SortOption>("newest");

  const courseNameById = useMemo(() => new Map(courses.map((c) => [c.id, c.name])), [courses]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    let list = lectures.filter((l) => {
      if (term && !l.file_name.toLowerCase().includes(term) && !l.lecturer_name?.toLowerCase().includes(term)) return false;
      if (courseFilter === "__none__" && l.course_id) return false;
      if (courseFilter && courseFilter !== "__none__" && l.course_id !== courseFilter) return false;
      if (statusFilter && l.status !== statusFilter) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "longest":
          return (b.duration_seconds ?? 0) - (a.duration_seconds ?? 0);
        case "shortest":
          return (a.duration_seconds ?? 0) - (b.duration_seconds ?? 0);
        case "name":
          return a.file_name.localeCompare(b.file_name);
        case "newest":
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

    return list;
  }, [lectures, search, courseFilter, statusFilter, sort]);

  if (lectures.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState message="No lectures yet — record or upload your first one above." />
      </div>
    );
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by file name or lecturer…"
          aria-label="Search lectures"
          className="min-w-[14rem] flex-1"
        />
        <Select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Filter by course">
          <option value="">All courses</option>
          <option value="__none__">No course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as LectureStatus | "")} aria-label="Filter by status">
          <option value="">All statuses</option>
          {(Object.keys(DOCUMENT_STATUS_LABELS) as LectureStatus[]).map((s) => (
            <option key={s} value={s}>{DOCUMENT_STATUS_LABELS[s].label}</option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortOption)} aria-label="Sort lectures">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="longest">Longest first</option>
          <option value="shortest">Shortest first</option>
          <option value="name">Name A-Z</option>
        </Select>
      </div>

      <p className="mt-2 text-xs text-white/40">
        {visible.length === lectures.length ? `${lectures.length} lecture${lectures.length === 1 ? "" : "s"}` : `${visible.length} of ${lectures.length} lectures`}
        {usageBytes !== null && ` · ${formatBytes(usageBytes)} of ${formatBytes(storageLimitBytes)} used`}
      </p>

      <div className="mt-3 space-y-3">
        {visible.length === 0 && <EmptyState message="No lectures match your filters." />}
        {visible.map((l) => {
          const courseName = l.course_id ? courseNameById.get(l.course_id) : null;
          return (
            <Link key={l.id} href={`/learning/lectures/${l.id}`} className="block">
              <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 hover:border-brand-purple-400/40">
                <div>
                  <p className="font-semibold">{l.file_name}</p>
                  <p className="mt-1 text-xs text-white/50">
                    {new Date(l.created_at).toLocaleString()}
                    {l.lecturer_name && ` · ${l.lecturer_name}`}
                    {l.duration_seconds != null && ` · ${formatDuration(l.duration_seconds)}`}
                  </p>
                  {l.status === "failed" && (
                    <div
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
                      <LectureRetranscribeButton lectureId={l.id} />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {courseName && <StatusBadge label={courseName} colorClassName="bg-white/10 text-white/70" />}
                  <StatusBadge label={DOCUMENT_STATUS_LABELS[l.status].label} colorClassName={DOCUMENT_STATUS_LABELS[l.status].color} />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
