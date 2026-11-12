export type StudentProfile = {
  customer_id: string;
  learning_level: string | null;
  institution_name: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
};

export type Course = {
  id: string;
  customer_id: string;
  name: string;
  code: string | null;
  description: string | null;
  created_at: string;
};

export type Subject = {
  id: string;
  course_id: string;
  name: string;
  created_at: string;
};

export type StudentNote = {
  id: string;
  customer_id: string;
  course_id: string | null;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export const TASK_PRIORITIES = ["low", "normal", "high"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_STATUSES = ["open", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "bg-white/10 text-white/60",
  normal: "bg-brand-blue-500/20 text-brand-blue-300",
  high: "bg-red-500/20 text-red-300",
};

export type PersonalTask = {
  id: string;
  customer_id: string;
  course_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
};

export const DOCUMENT_STATUSES = ["processing", "ready", "failed"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, { label: string; color: string }> = {
  processing: { label: "Processing", color: "bg-brand-blue-500/20 text-brand-blue-300" },
  ready: { label: "Ready", color: "bg-green-500/20 text-green-300" },
  failed: { label: "Failed", color: "bg-red-500/20 text-red-300" },
};

export type StudentDocument = {
  id: string;
  customer_id: string;
  course_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  extracted_text: string | null;
  status: DocumentStatus;
  error: string | null;
  created_at: string;
  updated_at: string;
};

// Lecture recordings go through the same processing/ready/failed lifecycle
// as documents, so they reuse DocumentStatus/DOCUMENT_STATUS_LABELS directly
// (the labels — "Processing"/"Ready"/"Failed" — are generic, not document-
// specific wording) rather than duplicating an identical type and color map.
export type LectureStatus = DocumentStatus;

export type LectureRecording = {
  id: string;
  customer_id: string;
  course_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  transcript: string | null;
  summary: string | null;
  status: LectureStatus;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export const GOAL_STATUSES = ["active", "completed", "abandoned"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_STATUS_COLORS: Record<GoalStatus, string> = {
  active: "bg-brand-blue-500/20 text-brand-blue-300",
  completed: "bg-green-500/20 text-green-300",
  abandoned: "bg-white/10 text-white/50",
};

export type PersonalGoal = {
  id: string;
  customer_id: string;
  course_id: string | null;
  title: string;
  description: string | null;
  target_date: string | null;
  status: GoalStatus;
  created_at: string;
  updated_at: string;
};

export const LEARNING_LEVELS = [
  "Secondary school",
  "SHS",
  "University",
  "College",
  "Independent learner",
  "Teacher / lecturer",
] as const;
