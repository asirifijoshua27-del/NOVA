export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  price: number;
  preview_image_path: string | null;
  file_path: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export const PURCHASE_STATUSES = ["pending_payment", "paid", "cancelled"] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  pending_payment: "Awaiting payment confirmation",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const PURCHASE_STATUS_COLORS: Record<PurchaseStatus, string> = {
  pending_payment: "bg-amber-400/20 text-amber-300",
  paid: "bg-emerald-500/20 text-emerald-300",
  cancelled: "bg-red-500/20 text-red-300",
};

export type Purchase = {
  id: string;
  customer_id: string;
  status: PurchaseStatus;
  total: number;
  payment_reference: string | null;
  credit_package_id: string | null;
  created_at: string;
  updated_at: string;
};

export type PurchaseItem = {
  id: string;
  purchase_id: string;
  product_id: string;
  unit_price: number;
  quantity: number;
};

export const MAX_PRODUCT_FILE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_PRODUCT_FILE_TYPES = [
  "application/pdf",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/png",
  "image/jpeg",
  "text/csv",
];

export const ALLOWED_PREVIEW_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// Mobile Money / bank transfer details shown at checkout, since there is no
// live payment gateway yet (that's Phase 6). Edit these with your real
// details before taking real orders.
export const MANUAL_PAYMENT_INSTRUCTIONS = {
  momoNumber: "0550000000", // TODO: replace with the real MTN/Telecel/AirtelTigo MoMo number
  momoName: "Nova Digital Studio",
  note: "Send the exact total shown, then paste the Mobile Money transaction ID below. We'll confirm it manually and unlock your download — usually within a few hours.",
};
