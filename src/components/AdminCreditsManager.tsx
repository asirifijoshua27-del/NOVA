"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CreditPackage, GenerationPricing } from "@/lib/credits";

export default function AdminCreditsManager({
  initialPackages,
  initialPricing,
}: {
  initialPackages: CreditPackage[];
  initialPricing: GenerationPricing[];
}) {
  const [packages, setPackages] = useState(initialPackages);
  const [pricing, setPricing] = useState(initialPricing);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function savePackage(pkg: CreditPackage) {
    setSavingId(pkg.id);
    setError("");
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("credit_packages")
      .update({
        name: pkg.name,
        description: pkg.description,
        price: pkg.price,
        credits: pkg.credits,
        bonus_credits: pkg.bonus_credits,
        is_active: pkg.is_active,
        sort_order: pkg.sort_order,
      })
      .eq("id", pkg.id);
    if (updateError) setError(updateError.message);
    setSavingId(null);
  }

  async function addPackage() {
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("credit_packages")
      .insert({ name: "New package", price: 0, credits: 1, bonus_credits: 0, sort_order: packages.length + 1 })
      .select("*")
      .single<CreditPackage>();
    if (insertError || !data) { setError(insertError?.message ?? "Could not create package."); return; }
    setPackages((prev) => [...prev, data]);
  }

  async function savePricing(row: GenerationPricing) {
    setSavingId(row.service_key);
    setError("");
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("generation_pricing")
      .update({ credit_cost: row.credit_cost, is_active: row.is_active })
      .eq("service_key", row.service_key);
    if (updateError) setError(updateError.message);
    setSavingId(null);
  }

  function updatePackage(id: string, patch: Partial<CreditPackage>) {
    setPackages((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  function updatePricing(key: string, patch: Partial<GenerationPricing>) {
    setPricing((prev) => prev.map((p) => (p.service_key === key ? { ...p, ...patch } : p)));
  }

  return (
    <div className="mt-8 space-y-10">
      {error && <p className="text-sm text-red-400">{error}</p>}

      <section>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Credit packages</h2>
          <button
            type="button"
            onClick={addPackage}
            className="rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
          >
            + Add package
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {packages.map((pkg) => (
            <div key={pkg.id} className="card-surface grid gap-3 rounded-xl p-4 sm:grid-cols-6 sm:items-end">
              <Field label="Name" value={pkg.name} onChange={(v) => updatePackage(pkg.id, { name: v })} />
              <NumField label="Price (GH₵)" value={pkg.price} step="0.01" onChange={(v) => updatePackage(pkg.id, { price: v })} />
              <NumField label="Credits" value={pkg.credits} onChange={(v) => updatePackage(pkg.id, { credits: v })} />
              <NumField label="Bonus" value={pkg.bonus_credits} onChange={(v) => updatePackage(pkg.id, { bonus_credits: v })} />
              <label className="flex items-center gap-2 text-xs text-white/70">
                <input
                  type="checkbox"
                  checked={pkg.is_active}
                  onChange={(e) => updatePackage(pkg.id, { is_active: e.target.checked })}
                />
                Active
              </label>
              <button
                type="button"
                onClick={() => savePackage(pkg)}
                disabled={savingId === pkg.id}
                className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {savingId === pkg.id ? "Saving…" : "Save"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Generation pricing</h2>
        <p className="mt-1 text-xs text-white/50">
          How many credits each AI service costs. A video service stays priced here even while
          video generation itself is disabled — see .env.example.
        </p>
        <div className="mt-4 space-y-3">
          {pricing.map((row) => (
            <div key={row.service_key} className="card-surface grid gap-3 rounded-xl p-4 sm:grid-cols-5 sm:items-end">
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-white/80">{row.label}</p>
                <p className="text-xs text-white/40">{row.service_key} · {row.category}</p>
              </div>
              <NumField label="Credit cost" value={row.credit_cost} onChange={(v) => updatePricing(row.service_key, { credit_cost: v })} />
              <label className="flex items-center gap-2 text-xs text-white/70">
                <input
                  type="checkbox"
                  checked={row.is_active}
                  onChange={(e) => updatePricing(row.service_key, { is_active: e.target.checked })}
                />
                Active
              </label>
              <button
                type="button"
                onClick={() => savePricing(row)}
                disabled={savingId === row.service_key}
                className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {savingId === row.service_key ? "Saving…" : "Save"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="sm:col-span-2">
      <label className="text-xs text-white/60">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-sm outline-none focus:border-brand-blue-400"
      />
    </div>
  );
}

function NumField({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <label className="text-xs text-white/60">{label}</label>
      <input
        type="number"
        min="0"
        step={step ?? "1"}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-sm outline-none focus:border-brand-blue-400"
      />
    </div>
  );
}
