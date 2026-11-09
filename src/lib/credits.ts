export type CreditPackage = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  credits: number;
  bonus_credits: number;
  is_active: boolean;
  sort_order: number;
};

export type Wallet = {
  customer_id: string;
  balance: number;
  total_purchased: number;
  total_spent: number;
  total_refunded: number;
  updated_at: string;
};

export type CreditTransactionType = "purchase" | "spend" | "refund" | "bonus" | "adjustment";

export type CreditTransaction = {
  id: string;
  customer_id: string;
  type: CreditTransactionType;
  amount: number;
  balance_after: number;
  purchase_id: string | null;
  generation_job_id: string | null;
  description: string | null;
  created_at: string;
};

export const CREDIT_TRANSACTION_LABELS: Record<CreditTransactionType, string> = {
  purchase: "Credit purchase",
  spend: "Spent on generation",
  refund: "Refund",
  bonus: "Bonus credit",
  adjustment: "Admin adjustment",
};

export type GenerationCategory = "image" | "video" | "document";

export type GenerationPricing = {
  service_key: string;
  label: string;
  category: GenerationCategory;
  credit_cost: number;
  is_active: boolean;
};

export const GENERATION_JOB_STATUSES = ["processing", "completed", "failed"] as const;
export type GenerationJobStatus = (typeof GENERATION_JOB_STATUSES)[number];

export const GENERATION_JOB_STATUS_LABELS: Record<GenerationJobStatus, string> = {
  processing: "Processing",
  completed: "Completed",
  failed: "Failed (refunded)",
};

export const GENERATION_JOB_STATUS_COLORS: Record<GenerationJobStatus, string> = {
  processing: "bg-amber-400/20 text-amber-300",
  completed: "bg-emerald-500/20 text-emerald-300",
  failed: "bg-red-500/20 text-red-300",
};

export type GenerationJob = {
  id: string;
  customer_id: string;
  service_key: string;
  credit_cost: number;
  status: GenerationJobStatus;
  input: Record<string, unknown>;
  output: { imagePath?: string; imagePaths?: string[]; videoPath?: string; documentPath?: string } | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};
