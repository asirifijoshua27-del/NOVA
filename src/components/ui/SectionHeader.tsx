export default function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      {description && <p className="mt-2 text-sm text-white/60">{description}</p>}
    </div>
  );
}
