import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

// Zero-cost lead capture: when Supabase isn't connected yet, enquiries are
// appended to a local JSON file so nothing is lost. Once Phase 2's database
// is configured, submissions go straight into the `enquiries` table instead.

const DATA_DIR = path.join(process.cwd(), "data");
const LEADS_FILE = path.join(DATA_DIR, "leads.json");
const MAX_FIELD_LENGTH = 2000;

// Public, unauthenticated form — same in-memory per-IP abuse guard shape as
// /api/ai/chat (including that route's own acknowledged limitation: resets
// on restart, not shared across server instances). Looser than the chat
// limiter since a contact submission is far cheaper to abuse but also one
// a real customer only submits rarely.
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  timestamps.push(now);
  requestLog.set(ip, timestamps);
  return timestamps.length > RATE_LIMIT;
}

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
  createdAt: string;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readLeads(): Promise<Lead[]> {
  try {
    const raw = await readFile(LEADS_FILE, "utf-8");
    return JSON.parse(raw) as Lead[];
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many submissions — please try again later." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const service = String(body.service ?? "").trim();
  const message = String(body.message ?? "").trim();

  if (!name || !email || !message) {
    return NextResponse.json(
      { error: "Name, email and message are required." },
      { status: 400 },
    );
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if ([name, email, phone, service, message].some((f) => f.length > MAX_FIELD_LENGTH)) {
    return NextResponse.json({ error: "One of the fields is too long." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("enquiries")
      .insert({ name, email, phone: phone || null, service: service || null, message });

    if (error) {
      return NextResponse.json({ error: "Could not save your enquiry. Please try again." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  const lead: Lead = {
    id: randomUUID(),
    name,
    email,
    phone,
    service,
    message,
    createdAt: new Date().toISOString(),
  };

  await mkdir(DATA_DIR, { recursive: true });
  const leads = await readLeads();
  leads.push(lead);
  await writeFile(LEADS_FILE, JSON.stringify(leads, null, 2), "utf-8");

  return NextResponse.json({ ok: true });
}
