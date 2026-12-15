// Tests for duebookMessage.ts. Most cases are ported from Duebook's own tests
// (src/domain/ledger.test.ts for money, src/domain/messages.test.ts for the reminder and its rules).

import { describe, it, expect } from 'vitest';
import { buildReminder, checkReminder, formatCedis, formatMoment, parseCedis, quietHours } from './duebookMessage';
import type { ReminderInput, SentReminder } from './duebookMessage';

// BLOCK A — The same small fake data as Duebook's fixtures.ts (names are invented).
const kofi: ReminderInput = {
  customerName: 'Kofi Mensah',
  shopName: "Auntie Ama's Provisions",
  shopPhone: '020 000 0000',
  balance: 12_000,
  since: '2026-11-01',
  statementUrl: 'https://duebook.example/s#abc',
};

// A moment in December 2026, on the device's own clock (like the original tests).
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);
const sent = (...dates: Date[]): SentReminder[] => dates.map((d) => ({ at: d.toISOString() }));

// BLOCK B — Money (ported from ledger.test.ts).
describe('money', () => {
  it('formats pesewas as cedis', () => {
    expect(formatCedis(123_450)).toBe('GH₵1,234.50');
    expect(formatCedis(4_500)).toBe('GH₵45.00');
    expect(formatCedis(5)).toBe('GH₵0.05');
  });

  it('reads what the owner typed, and refuses nonsense', () => {
    expect(parseCedis('1,234.5')).toEqual({ ok: true, pesewas: 123_450 });
    expect(parseCedis(' 45 ')).toEqual({ ok: true, pesewas: 4_500 });
    expect(parseCedis('GH₵12.05')).toEqual({ ok: true, pesewas: 1_205 });
    expect(parseCedis('12.345').ok).toBe(false);
    expect(parseCedis('-5').ok).toBe(false);
    expect(parseCedis('abc').ok).toBe(false);
  });

  it('accepts the other ways a shop owner types an amount', () => {
    expect(parseCedis('GHS 1 000')).toEqual({ ok: true, pesewas: 100_000 });
    expect(parseCedis('gh₵7')).toEqual({ ok: true, pesewas: 700 });
    expect(parseCedis('0')).toEqual({ ok: true, pesewas: 0 });
    // 4.35 * 100 is 434.99999999999994 in JavaScript: rounding keeps it at 435 pesewas
    expect(parseCedis('4.35')).toEqual({ ok: true, pesewas: 435 });
  });

  it('explains a refused amount in one sentence', () => {
    for (const text of ['', '12.', '.5', '₵12', '1e3', '12,5.']) {
      const result = parseCedis(text);
      expect(result.ok, text).toBe(false);
      if (!result.ok) expect(result.error).toContain('cedis');
    }
  });
});

// BLOCK C — The reminder message (ported from messages.test.ts, then the exact words).
describe('the reminder message', () => {
  it('stays polite: no threat words, first name only', () => {
    const text = buildReminder(kofi);
    expect(text).toContain('friendly reminder');
    expect(text).toContain('since 1 Nov 2026');
    expect(text).not.toContain('Mensah');
    expect(text).not.toMatch(/overdue|police|legal|final|urgent|immediately/i);
  });

  it('is word for word the Duebook text', () => {
    expect(buildReminder(kofi)).toBe(
      [
        "Hello Kofi, a friendly reminder from Auntie Ama's Provisions.",
        'Your balance is GH₵120.00, since 1 Nov 2026.',
        'You can pay whenever it suits you, in part or in full.',
        'Your statement: https://duebook.example/s#abc',
        'If you think this is a mistake, just reply. Thank you!',
        "Auntie Ama's Provisions — 020 000 0000",
      ].join('\n'),
    );
  });

  it('leaves out what it does not know', () => {
    const text = buildReminder({ ...kofi, shopName: '', shopPhone: '', since: null });
    expect(text).toBe(
      [
        'Hello Kofi, a friendly reminder from the shop.',
        'Your balance is GH₵120.00.',
        'You can pay whenever it suits you, in part or in full.',
        'Your statement: https://duebook.example/s#abc',
        'If you think this is a mistake, just reply. Thank you!',
      ].join('\n'),
    );
  });

  it('uses only the first name, even with extra spaces', () => {
    expect(buildReminder({ ...kofi, customerName: '  Kofi   Mensah ' })).toMatch(/^Hello Kofi, /);
  });
});

// BLOCK D — Quiet hours on their own: what the demo's clock shows.
describe('quiet hours', () => {
  it('is open from 8:00 to 18:59', () => {
    for (const now of [at(15, 8), at(15, 12, 30), at(15, 18, 59)]) {
      expect(quietHours(now), now.toString()).toMatchObject({ locked: false, nextAllowed: null });
    }
  });

  it('locks before 8:00 and unlocks at 8:00 the same morning', () => {
    for (const now of [at(15, 0), at(15, 7, 59)]) {
      expect(quietHours(now)).toEqual({
        locked: true,
        message: 'Quiet hours: reminders can be sent between 8:00 and 19:00.',
        nextAllowed: at(15, 8),
      });
    }
  });

  it('locks from 19:00 and unlocks at 8:00 the next morning, even across a month end', () => {
    expect(quietHours(at(15, 19)).nextAllowed).toEqual(at(16, 8));
    expect(quietHours(at(15, 23, 59)).nextAllowed).toEqual(at(16, 8));
    expect(quietHours(at(31, 19, 30)).nextAllowed).toEqual(new Date(2027, 0, 1, 8, 0));
  });

  it('formats the unlock time like the app does', () => {
    expect(formatMoment(at(16, 8).toISOString())).toBe('16 Dec, 08:00');
  });
});

// BLOCK E — The whole reminder check (ported from messages.test.ts).
describe('the whole reminder check', () => {
  it('allows a reminder in the daytime when money is owed', () => {
    expect(checkReminder(at(15, 10), 5_000, [])).toEqual({ ok: true });
  });

  it('refuses when nothing is owed, before even looking at the clock', () => {
    expect(checkReminder(at(15, 10), 0, [])).toMatchObject({ ok: false, reason: 'nothing-owed' });
    expect(checkReminder(at(15, 22), 0, [])).toMatchObject({ ok: false, reason: 'nothing-owed' });
  });

  it('refuses before 8:00 and from 19:00, and says when it becomes possible', () => {
    const early = checkReminder(at(15, 7), 5_000, []);
    expect(early).toMatchObject({ ok: false, reason: 'quiet-hours' });
    if (!early.ok) expect(early.nextAllowed).toEqual(at(15, 8));
    const late = checkReminder(at(15, 19), 5_000, []);
    if (!late.ok) expect(late.nextAllowed).toEqual(at(16, 8));
    expect(checkReminder(at(15, 18), 5_000, [])).toEqual({ ok: true });
  });

  it('waits 3 days between reminders', () => {
    const tooSoon = checkReminder(at(15, 10), 5_000, sent(at(13, 10)));
    expect(tooSoon).toMatchObject({ ok: false, reason: 'too-soon' });
    if (!tooSoon.ok) expect(tooSoon.nextAllowed).toEqual(at(16, 10));
    expect(checkReminder(at(16, 10), 5_000, sent(at(13, 10)))).toEqual({ ok: true });
  });

  it('never more than 4 in 30 days', () => {
    const four = sent(at(1, 10), at(4, 10), at(7, 10), at(10, 10));
    const capped = checkReminder(at(15, 10), 5_000, four);
    expect(capped).toMatchObject({ ok: false, reason: 'monthly-cap' });
    // the oldest of the four leaves the 30-day window on 31 December
    if (!capped.ok) expect(capped.nextAllowed).toEqual(at(31, 10));
  });
});

// BLOCK F — What a demo form does: typed text in, message out.
describe('a demo form, end to end', () => {
  it('turns a typed amount into the reminder text', () => {
    const amount = parseCedis('GH₵ 1,250');
    expect(amount).toEqual({ ok: true, pesewas: 125_000 });
    if (amount.ok) {
      expect(buildReminder({ ...kofi, balance: amount.pesewas })).toContain('Your balance is GH₵1,250.00, since 1 Nov 2026.');
    }
  });
});
