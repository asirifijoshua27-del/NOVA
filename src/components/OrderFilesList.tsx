export type DisplayFile = {
  id: string;
  fileName: string;
  kind: "brief" | "deliverable";
  createdAt: string;
  url: string | null;
};

export default function OrderFilesList({ files, emptyText }: { files: DisplayFile[]; emptyText: string }) {
  if (files.length === 0) {
    return <p className="text-sm text-white/50">{emptyText}</p>;
  }

  return (
    <ul className="space-y-2">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm">
          <span className="truncate">
            {f.kind === "deliverable" ? "📦 " : "📎 "}
            {f.fileName}
          </span>
          {f.url ? (
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-brand-blue-400 hover:underline">
              Download
            </a>
          ) : (
            <span className="shrink-0 text-white/30">Unavailable</span>
          )}
        </li>
      ))}
    </ul>
  );
}
