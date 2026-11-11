export default function LearningLoading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse px-4 py-10 sm:px-6" role="status" aria-label="Loading">
      <div className="h-6 w-40 rounded bg-white/10" />
      <div className="mt-3 h-8 w-64 rounded bg-white/10" />
      <div className="mt-6 flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-white/10" />
        ))}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="card-surface h-28 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
