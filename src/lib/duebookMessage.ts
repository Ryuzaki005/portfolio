// DUEBOOK MESSAGE: three rules of Duebook, ported to run in the browser.
//
// Duebook is a customer credit book for small shops in Ghana (an offline React app).
// This file copies, with the same behaviour:
//   - money: amounts are whole pesewas (GH₵1.00 = 100 pesewas), shown as "GH₵1,234.50";
//   - the polite WhatsApp reminder the shop owner sends, word for word;
//   - the quiet hours (no reminders before 8:00 or from 19:00) and the other reminder limits.
// Copied from (read-only) the duebook repository: src/domain/money.ts, dates.ts,
// messages.ts and reminderRules.ts.

// BLOCK A — Pesewas → text. 123450 → "GH₵1,234.50".
// Money is always a whole number of pesewas, so adding amounts never gives rounding errors.
const CEDIS = new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', minimumFractionDigits: 2 });

export function formatCedis(pesewas: number): string {
  return CEDIS.format(pesewas / 100);
}

// BLOCK B — What the shop owner typed → pesewas. "1,234.5" → 123450.
// Same rule as Duebook's parseAmount: spaces and commas are ignored, "GH₵" or "GHS" in front is
// allowed, then digits with at most 2 decimals. No minus sign, no letters.
// Duebook answers null for anything else; here the answer carries a sentence a form can show.
export type ParsedAmount =
  | { ok: true; pesewas: number }
  | { ok: false; error: string };

export function parseCedis(text: string): ParsedAmount {
  const clean = text.replace(/[\s,]/g, '').replace(/^(GH₵|GHS)/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return { ok: false, error: 'Type an amount in cedis, like 45 or 1,234.50 (no minus sign, at most 2 decimals).' };
  }
  // Math.round removes tiny float errors: 4.35 * 100 = 434.99999999999994, which becomes 435.
  return { ok: true, pesewas: Math.round(Number(clean) * 100) };
}

// BLOCK C — Dates for people.
// A day is stored as "YYYY-MM-DD" text: "2026-11-01" → "1 Nov 2026".
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return format.format(new Date(Date.UTC(y, m - 1, d)));
}

// A moment, in the device's own time zone: "16 Dec, 08:00".
// Duebook shows it after a locked reminder: "Possible from 16 Dec, 08:00."
export function formatMoment(iso: string): string {
  const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return format.format(new Date(iso));
}

// BLOCK D — The friendly reminder, word for word as Duebook writes it.
// Same tone at 5 days or 50 days: first name only, no pressure, no shame, "just reply" if it looks wrong.
// The app never sends it: it opens WhatsApp with this text ready, and the owner presses send.
export type ReminderInput = {
  customerName: string; // full name as saved; only the first word is used
  shopName: string; // "" becomes "the shop"
  shopPhone: string; // "" means no last line
  balance: number; // what the customer owes, in pesewas
  since: string | null; // the day of the oldest unpaid credit, "YYYY-MM-DD", or null
  statementUrl: string; // the link to the customer's statement
};

export function buildReminder(input: ReminderInput): string {
  const firstName = input.customerName.trim().split(/\s+/)[0] || input.customerName;
  const shop = input.shopName || 'the shop';
  const sinceText = input.since ? `, since ${formatDay(input.since)}` : '';
  const phoneLine = input.shopPhone ? `\n${shop} — ${input.shopPhone}` : '';
  return [
    `Hello ${firstName}, a friendly reminder from ${shop}.`,
    `Your balance is ${formatCedis(input.balance)}${sinceText}.`,
    'You can pay whenever it suits you, in part or in full.',
    `Your statement: ${input.statementUrl}`,
    `If you think this is a mistake, just reply. Thank you!${phoneLine}`,
  ].join('\n');
}

// BLOCK E — Quiet hours: no reminders before 8:00, nor from 19:00.
// The hour comes from the device's own clock and time zone, like in the app (Ghana is on GMT all year).
// 18:59 is still open; at 19:00 the button locks until 8:00 the next morning.
export const QUIET_BEFORE_HOUR = 8;
export const QUIET_FROM_HOUR = 19;

export type QuietHoursCheck = {
  locked: boolean; // true: the "Send a reminder" button is locked
  message: string; // why, in one sentence
  nextAllowed: Date | null; // when it unlocks; null when it is not locked
};

export function quietHours(now: Date): QuietHoursCheck {
  const hour = now.getHours();
  if (hour < QUIET_BEFORE_HOUR || hour >= QUIET_FROM_HOUR) {
    // It unlocks at 8:00: later today in the early morning, tomorrow in the evening.
    const next = new Date(now);
    if (hour >= QUIET_FROM_HOUR) next.setDate(next.getDate() + 1);
    next.setHours(QUIET_BEFORE_HOUR, 0, 0, 0);
    return { locked: true, message: 'Quiet hours: reminders can be sent between 8:00 and 19:00.', nextAllowed: next };
  }
  return { locked: false, message: 'It is between 8:00 and 19:00, so a reminder can be sent now.', nextAllowed: null };
}

// BLOCK F — The whole reminder check, in Duebook's order:
// is anything owed? is it daytime? was the last reminder at least 3 days ago? fewer than 4 in 30 days?
// When the answer is no, it says why and, when it knows, from when it becomes possible.
export const MIN_DAYS_BETWEEN = 3;
export const MAX_IN_30_DAYS = 4;
const DAY = 86_400_000; // one day, in milliseconds

export type SentReminder = { at: string }; // when a reminder was opened in WhatsApp (ISO date-time)

export type ReminderCheck =
  | { ok: true }
  | {
      ok: false;
      reason: 'nothing-owed' | 'quiet-hours' | 'too-soon' | 'monthly-cap';
      message: string;
      nextAllowed: Date | null;
    };

export function checkReminder(now: Date, balance: number, reminders: SentReminder[]): ReminderCheck {
  if (balance <= 0) {
    return { ok: false, reason: 'nothing-owed', message: 'Nothing is owed: no reminder needed.', nextAllowed: null };
  }

  const quiet = quietHours(now);
  if (quiet.locked) {
    return { ok: false, reason: 'quiet-hours', message: quiet.message, nextAllowed: quiet.nextAllowed };
  }

  const times = reminders.map((r) => new Date(r.at).getTime()).sort((a, b) => b - a); // newest first
  if (times.length > 0 && now.getTime() - times[0] < MIN_DAYS_BETWEEN * DAY) {
    return {
      ok: false,
      reason: 'too-soon',
      message: `A reminder was sent less than ${MIN_DAYS_BETWEEN} days ago.`,
      nextAllowed: new Date(times[0] + MIN_DAYS_BETWEEN * DAY),
    };
  }

  const recent = times.filter((t) => now.getTime() - t < 30 * DAY);
  if (recent.length >= MAX_IN_30_DAYS) {
    const oldestRecent = recent[recent.length - 1];
    return {
      ok: false,
      reason: 'monthly-cap',
      message: `${MAX_IN_30_DAYS} reminders were already sent in the last 30 days.`,
      nextAllowed: new Date(oldestRecent + 30 * DAY),
    };
  }

  return { ok: true };
}
