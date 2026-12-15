// Tests for dataCost.ts: the page weight receipt.

import { describe, it, expect } from 'vitest';
import { formatBytes, sumTransferBytes, visitsPerGigabyte } from './dataCost';

// BLOCK A — Bytes as text: decimal units, 1 kB = 1,000 bytes.
describe('formatBytes', () => {
  it('shows small sizes in bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(999)).toBe('999 B');
  });

  it('uses decimal kilobytes: 1 kB = 1,000 bytes', () => {
    expect(formatBytes(1_000)).toBe('1.0 kB');
    expect(formatBytes(1_024)).toBe('1.0 kB');
    expect(formatBytes(1_250)).toBe('1.3 kB');
    expect(formatBytes(182_400)).toBe('182.4 kB');
  });

  it('moves to MB and GB for bigger sizes', () => {
    expect(formatBytes(1_250_000)).toBe('1.25 MB');
    expect(formatBytes(45_678_901)).toBe('45.68 MB');
    expect(formatBytes(2_000_000_000)).toBe('2.00 GB');
  });

  it('rounds before choosing the unit, so it never shows "1000.0 kB"', () => {
    expect(formatBytes(999.5)).toBe('1.0 kB');
    expect(formatBytes(999_949)).toBe('999.9 kB');
    expect(formatBytes(999_950)).toBe('1.00 MB');
    expect(formatBytes(999_994_999)).toBe('999.99 MB');
    expect(formatBytes(999_995_000)).toBe('1.00 GB');
  });

  it('shows 0 B for anything that is not a positive number', () => {
    for (const value of [-5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatBytes(value), String(value)).toBe('0 B');
    }
  });
});

// BLOCK B — Visits per gigabyte of mobile data.
describe('visitsPerGigabyte', () => {
  it('counts whole visits in 1 GB (1,000,000,000 bytes), rounded down', () => {
    expect(visitsPerGigabyte(200_000)).toBe(5_000);
    expect(visitsPerGigabyte(182_400)).toBe(5_482);
    expect(visitsPerGigabyte(1_000_000_000)).toBe(1);
    expect(visitsPerGigabyte(1_000_000_001)).toBe(0);
  });

  it('returns null when there is nothing to divide by', () => {
    for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(visitsPerGigabyte(value), String(value)).toBeNull();
    }
  });
});

// BLOCK C — Adding up the browser's timing entries.
describe('sumTransferBytes', () => {
  it('adds up the bytes that crossed the network', () => {
    expect(sumTransferBytes([{ transferSize: 4_200 }, { transferSize: 1_300 }, { transferSize: 500 }])).toBe(6_000);
  });

  it('counts the compressed body of a file that came from the cache', () => {
    // transferSize 0 = served from the cache: a first visit would download encodedBodySize
    expect(sumTransferBytes([{ transferSize: 0, encodedBodySize: 25_000 }])).toBe(25_000);
  });

  it('keeps the real transfer size when there is one', () => {
    // a file checked again with the server (304): only the headers travelled
    expect(sumTransferBytes([{ transferSize: 300, encodedBodySize: 25_000 }])).toBe(300);
  });

  it('ignores missing or broken values', () => {
    const entries = [
      {},
      { transferSize: undefined, encodedBodySize: undefined },
      { transferSize: Number.NaN, encodedBodySize: -1 },
      { transferSize: Number.POSITIVE_INFINITY },
      { encodedBodySize: 800 }, // no transferSize at all: the compressed body still counts
    ];
    expect(sumTransferBytes(entries)).toBe(800);
  });

  it('returns 0 for an empty list', () => {
    expect(sumTransferBytes([])).toBe(0);
  });

  it('works on objects shaped like the browser timing entries', () => {
    // What performance.getEntriesByType('navigation') and ('resource') return, with their other fields.
    const page = { name: 'https://example.com/', entryType: 'navigation', duration: 412, transferSize: 6_120, encodedBodySize: 5_800, decodedBodySize: 21_000 };
    const font = { name: 'https://example.com/fonts/a.woff2', entryType: 'resource', initiatorType: 'css', transferSize: 0, encodedBodySize: 31_000, decodedBodySize: 31_000 };
    const style = { name: 'https://example.com/style.css', entryType: 'resource', initiatorType: 'link', transferSize: 3_400, encodedBodySize: 3_100, decodedBodySize: 12_000 };
    expect(sumTransferBytes([page, font, style])).toBe(6_120 + 31_000 + 3_400);
  });
});
