export default function LoadingState({ message = "Loading…" }: { message?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-sm text-white/50" role="status">
      <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-white/40" />
      <span>{message}</span>
    </div>
  );
}
