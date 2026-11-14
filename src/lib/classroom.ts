export type TeacherProfile = {
  customer_id: string;
  bio: string | null;
  created_at: string;
};

export type SchoolClass = {
  id: string;
  teacher_id: string;
  name: string;
  description: string | null;
  join_code: string;
  institution_id: string | null;
  created_at: string;
};

export type ClassEnrollment = {
  id: string;
  class_id: string;
  student_id: string;
  enrolled_at: string;
};

export type ClassAssignment = {
  id: string;
  class_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  points: number | null;
  created_at: string;
  updated_at: string;
};

export type AssignmentSubmission = {
  id: string;
  assignment_id: string;
  student_id: string;
  content: string;
  grade: number | null;
  feedback: string | null;
  submitted_at: string;
  graded_at: string | null;
  updated_at: string;
};

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I — easy to read aloud

// A shareable classroom code, not a security token — collisions are rare
// enough at this app's scale that a plain retry-on-conflict at the insert
// site is all that's needed, no crypto requirement.
export function generateJoinCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}
