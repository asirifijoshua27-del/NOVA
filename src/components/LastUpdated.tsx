"use client";

import { useEffect, useState } from "react";

export default function LastUpdated() {
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    setDate(new Date().toLocaleDateString());
  }, []);

  return <>{date ?? "—"}</>;
}
