import { PURCHASE_STATUS_COLORS, PURCHASE_STATUS_LABELS, type PurchaseStatus } from "@/lib/products";

export default function PurchaseStatusBadge({ status }: { status: PurchaseStatus }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${PURCHASE_STATUS_COLORS[status]}`}>
      {PURCHASE_STATUS_LABELS[status]}
    </span>
  );
}
