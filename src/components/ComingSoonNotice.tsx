export default function ComingSoonNotice({
  title,
  description,
  phase,
}: {
  title: string;
  description: string;
  phase: string;
}) {
  return (
    <div className="card-surface rounded-2xl p-8 text-center">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue-400">Coming soon · {phase}</p>
      <h2 className="mt-2 text-xl font-bold">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm text-white/60">{description}</p>
    </div>
  );
}
