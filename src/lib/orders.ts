export const ORDER_STATUSES = [
  "pending",
  "in_review",
  "in_progress",
  "awaiting_feedback",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending review",
  in_review: "In review",
  in_progress: "In progress",
  awaiting_feedback: "Awaiting your feedback",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-white/10 text-white/70",
  in_review: "bg-brand-blue-500/20 text-brand-blue-400",
  in_progress: "bg-brand-purple-500/20 text-brand-purple-300",
  awaiting_feedback: "bg-amber-400/20 text-amber-300",
  completed: "bg-emerald-500/20 text-emerald-300",
  cancelled: "bg-red-500/20 text-red-300",
};

export type Order = {
  id: string;
  customer_id: string;
  division: string;
  title: string;
  brief: string;
  status: OrderStatus;
  price: number | null;
  revisions_included: number;
  revisions_used: number;
  created_at: string;
  updated_at: string;
};

export type OrderFile = {
  id: string;
  order_id: string;
  uploaded_by: string;
  file_path: string;
  file_name: string;
  kind: "brief" | "deliverable";
  created_at: string;
};

export type OrderMessage = {
  id: string;
  order_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_FILE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "video/mp4",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
