"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type RosterEntry = {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  enrolledAt: string;
};

export default function RosterManager({ classId, initialRoster }: { classId: string; initialRoster: RosterEntry[] }) {
  const [roster, setRoster] = useState(initialRoster);
  const [error, setError] = useState("");

  async function handleRemove(enrollmentId: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("class_enrollments").delete().eq("id", enrollmentId);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setRoster((prev) => prev.filter((r) => r.enrollmentId !== enrollmentId));
  }

  return (
    <div className="mt-6">
      <h2 className="text-lg font-bold">Roster ({roster.length})</h2>
      {error && <p className="mb-3 mt-3 text-sm text-red-400" role="alert">{error}</p>}
      {roster.length === 0 ? (
        <p className="mt-3 text-sm text-white/50">No students enrolled yet — share the join code above.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {roster.map((r) => (
            <div key={r.enrollmentId} className="card-surface flex items-center justify-between gap-3 rounded-xl p-3 text-sm">
              <div>
                <p>{r.studentName}</p>
                <p className="text-xs text-white/40">Joined {new Date(r.enrolledAt).toLocaleDateString()}</p>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(r.enrollmentId)}
                aria-label={`Remove ${r.studentName} from class`}
                className="text-xs font-semibold text-red-400 hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
