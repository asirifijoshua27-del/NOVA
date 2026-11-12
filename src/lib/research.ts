export const ACADEMIC_LEVELS = [
  "secondary_school",
  "shs",
  "diploma",
  "undergraduate",
  "postgraduate",
] as const;
export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export const ACADEMIC_LEVEL_LABELS: Record<AcademicLevel, string> = {
  secondary_school: "Secondary school",
  shs: "SHS",
  diploma: "Diploma",
  undergraduate: "Undergraduate",
  postgraduate: "Postgraduate",
};

export const REFERENCING_STYLES = ["APA", "MLA", "Harvard", "IEEE"] as const;
export type ReferencingStyle = (typeof REFERENCING_STYLES)[number];

export const RESEARCH_PROJECT_STATUSES = ["draft", "active", "completed", "archived"] as const;
export type ResearchProjectStatus = (typeof RESEARCH_PROJECT_STATUSES)[number];

export const RESEARCH_PROJECT_STATUS_COLORS: Record<ResearchProjectStatus, string> = {
  draft: "bg-white/10 text-white/60",
  active: "bg-brand-blue-500/20 text-brand-blue-300",
  completed: "bg-green-500/20 text-green-300",
  archived: "bg-white/5 text-white/40",
};

export type ResearchProject = {
  id: string;
  customer_id: string;
  title: string;
  topic: string | null;
  assignment_question: string | null;
  subject: string | null;
  academic_level: AcademicLevel | null;
  objectives: string | null;
  required_word_count: number | null;
  required_page_count: number | null;
  formatting_instructions: string | null;
  referencing_style: ReferencingStyle | null;
  lecturer_instructions: string | null;
  status: ResearchProjectStatus;
  draft_content: string | null;
  created_at: string;
  updated_at: string;
};

export type ResearchDocument = {
  id: string;
  project_id: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  created_at: string;
};

export type ResearchSource = {
  id: string;
  project_id: string;
  title: string;
  url: string;
  snippet: string | null;
  published_date: string | null;
  search_query: string | null;
  author: string | null;
  created_at: string;
};
