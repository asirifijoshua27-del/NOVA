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

export const LEARNING_LEVELS = [
  "Secondary school",
  "SHS",
  "University",
  "College",
  "Independent learner",
  "Teacher / lecturer",
] as const;
