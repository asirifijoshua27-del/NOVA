export const INSTITUTION_ROLES = ["admin", "teacher"] as const;
export type InstitutionRole = (typeof INSTITUTION_ROLES)[number];

export type Institution = {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
};

export type InstitutionMembership = {
  id: string;
  institution_id: string;
  customer_id: string;
  role: InstitutionRole;
  joined_at: string;
};

export type ClassSummaryRow = {
  class_id: string;
  class_name: string;
  teacher_name: string | null;
  student_count: number;
};
