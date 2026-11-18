"use client";

import { useState } from "react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import type { Flashcard } from "@/lib/flashcardGenerator";

// Generic, same { sourceText } contract as QuizGenerator.tsx — reusable
// anywhere a chunk of text needs a flashcard deck, wired only into the
// lecture page for now.
export default function FlashcardDeck({ sourceText }: { sourceText: string }) {
  const [cards, setCards] = useState<Flashcard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate() {
    setLoading(true);
    setError("");
    setIndex(0);
    setFlipped(false);
    try {
      const res = await fetch("/api/learning/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not generate flashcards.");
        setLoading(false);
        return;
      }
      setCards(data.cards);
    } catch {
      setError("Could not generate flashcards. Please try again.");
    }
    setLoading(false);
  }

  function shuffle() {
    if (!cards) return;
    const shuffled = [...cards];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setCards(shuffled);
    setIndex(0);
    setFlipped(false);
  }

  function next() {
    if (!cards) return;
    setIndex((i) => (i + 1) % cards.length);
    setFlipped(false);
  }

  function previous() {
    if (!cards) return;
    setIndex((i) => (i - 1 + cards.length) % cards.length);
    setFlipped(false);
  }

  const current = cards?.[index];

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Flashcards</h2>
        <Button size="sm" onClick={handleGenerate} disabled={loading}>
          {loading ? "Generating…" : cards ? "Regenerate" : "Generate flashcards"}
        </Button>
      </div>

      {error && <p className="mt-2 text-sm text-red-400" role="alert">{error}</p>}

      {current && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full text-left"
            aria-label={flipped ? "Showing back — click to show front" : "Showing front — click to reveal back"}
          >
            <Card padding="lg" className="flex min-h-[140px] items-center justify-center text-center">
              <p className="text-base font-medium text-white/90">{flipped ? current.back : current.front}</p>
            </Card>
          </button>
          <p className="mt-2 text-center text-xs text-white/40">
            Card {index + 1} of {cards!.length} · tap the card to flip
          </p>
          <div className="mt-3 flex items-center justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={previous}>Previous</Button>
            <Button variant="secondary" size="sm" onClick={shuffle}>Shuffle</Button>
            <Button variant="secondary" size="sm" onClick={next}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
