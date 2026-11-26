"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { BudgetCategory, BudgetTransaction, TransactionType } from "@/lib/learning";

const CURRENCY = "GH₵";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function BudgetManager({
  initialCategories,
  initialTransactions,
}: {
  initialCategories: BudgetCategory[];
  initialTransactions: BudgetTransaction[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [error, setError] = useState("");

  const [categoryName, setCategoryName] = useState("");
  const [categoryLimit, setCategoryLimit] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);

  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [occurredOn, setOccurredOn] = useState(todayIso());
  const [description, setDescription] = useState("");
  const [savingTransaction, setSavingTransaction] = useState(false);

  const categoryName_ = (id: string | null) => categories.find((c) => c.id === id)?.name;

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    setSavingCategory(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setSavingCategory(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("budget_categories")
      .insert({
        customer_id: user.id,
        name: categoryName.trim(),
        monthly_limit: categoryLimit ? Number(categoryLimit) : null,
      })
      .select("*")
      .single<BudgetCategory>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create category.");
      setSavingCategory(false);
      return;
    }

    setCategories((prev) => [...prev, data]);
    setCategoryName("");
    setCategoryLimit("");
    setSavingCategory(false);
  }

  async function handleDeleteCategory(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("budget_categories").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setTransactions((prev) => prev.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)));
  }

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!amount || Number.isNaN(value) || value <= 0) return;
    setSavingTransaction(true);
    setError("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Your session expired — please log in again.");
      setSavingTransaction(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("budget_transactions")
      .insert({
        customer_id: user.id,
        type,
        amount: value,
        category_id: categoryId || null,
        occurred_on: occurredOn,
        description: description.trim() || null,
      })
      .select("*")
      .single<BudgetTransaction>();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not log transaction.");
      setSavingTransaction(false);
      return;
    }

    setTransactions((prev) => [data, ...prev]);
    setAmount("");
    setDescription("");
    setSavingTransaction(false);
  }

  async function handleDeleteTransaction(id: string) {
    const supabase = createClient();
    const { error: deleteError } = await supabase.from("budget_transactions").delete().eq("id", id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }

  const totalIncome = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
  const net = totalIncome - totalExpense;

  const spendByCategory: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== "expense" || !t.category_id) continue;
    spendByCategory[t.category_id] = (spendByCategory[t.category_id] ?? 0) + t.amount;
  }

  const sortedTransactions = [...transactions].sort((a, b) => (a.occurred_on < b.occurred_on ? 1 : -1));

  return (
    <div className="mt-8">
      {/* This month's summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SummaryCard label="Income" value={`${CURRENCY}${totalIncome.toFixed(2)}`} tone="text-green-300" />
        <SummaryCard label="Expense" value={`${CURRENCY}${totalExpense.toFixed(2)}`} tone="text-red-300" />
        <SummaryCard label="Net" value={`${CURRENCY}${net.toFixed(2)}`} tone={net >= 0 ? "text-green-300" : "text-red-300"} />
      </div>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      {/* Categories */}
      <section className="mt-8">
        <h2 className="text-lg font-bold">Categories</h2>
        <form onSubmit={handleAddCategory} className="card-surface mt-3 grid gap-3 rounded-2xl p-5 sm:grid-cols-4">
          <input
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder="Category (e.g. Transport)"
            aria-label="Category name"
            required
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-2"
          />
          <input
            type="number"
            min="0"
            step="0.01"
            value={categoryLimit}
            onChange={(e) => setCategoryLimit(e.target.value)}
            placeholder={`Monthly limit (${CURRENCY}, optional)`}
            aria-label="Monthly limit"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={savingCategory}
            className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {savingCategory ? "Adding…" : "+ Add category"}
          </button>
        </form>

        {categories.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No categories yet — add one to track spend against a limit.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {categories.map((c) => {
              const spent = spendByCategory[c.id] ?? 0;
              const pct = c.monthly_limit ? Math.min(100, Math.round((spent / c.monthly_limit) * 100)) : null;
              return (
                <div key={c.id} className="card-surface rounded-xl p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{c.name}</p>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-white/50">
                        {CURRENCY}
                        {spent.toFixed(2)}
                        {c.monthly_limit ? ` / ${CURRENCY}${c.monthly_limit.toFixed(2)}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(c.id)}
                        aria-label={`Delete "${c.name}"`}
                        className="text-xs font-semibold text-red-400 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {pct !== null && (
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${pct >= 100 ? "bg-red-500" : "bg-gradient-to-r from-brand-blue-500 to-brand-purple-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Transactions */}
      <section className="mt-8">
        <h2 className="text-lg font-bold">Transactions (this month)</h2>
        <form onSubmit={handleAddTransaction} className="card-surface mt-3 grid gap-3 rounded-2xl p-5 sm:grid-cols-5">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as TransactionType)}
            aria-label="Type"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Amount (${CURRENCY})`}
            aria-label="Amount"
            required
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Category (optional)"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          >
            <option value="">No category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            aria-label="Date"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400"
          />
          <button
            type="submit"
            disabled={savingTransaction}
            className="rounded-full bg-gradient-to-r from-brand-blue-500 to-brand-purple-500 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {savingTransaction ? "Adding…" : "+ Log"}
          </button>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            aria-label="Description"
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm outline-none focus:border-brand-blue-400 sm:col-span-5"
          />
        </form>

        {sortedTransactions.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No transactions logged this month yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {sortedTransactions.map((t) => (
              <div key={t.id} className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 text-sm">
                <div>
                  <p>
                    <span className={t.type === "income" ? "text-green-300" : "text-red-300"}>
                      {t.type === "income" ? "+" : "−"}
                      {CURRENCY}
                      {t.amount.toFixed(2)}
                    </span>
                    {t.description && <span className="text-white/70"> · {t.description}</span>}
                  </p>
                  <p className="text-xs text-white/40">
                    {new Date(t.occurred_on).toLocaleDateString()}
                    {categoryName_(t.category_id) && ` · ${categoryName_(t.category_id)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTransaction(t.id)}
                  aria-label="Delete transaction"
                  className="text-xs font-semibold text-red-400 hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="card-surface rounded-2xl p-4 text-center">
      <p className={`text-xl font-extrabold ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-white/50">{label}</p>
    </div>
  );
}
