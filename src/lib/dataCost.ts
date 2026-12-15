// DATA COST: the "page weight receipt". How heavy was this visit, and how many visits
// like it fit in a prepaid mobile data bundle?
// Pure helpers: they receive plain numbers and objects and never read `performance` themselves,
// so they run the same in a test as in the browser. The page script reads the browser's
// timing entries and passes them in.

// BLOCK A — Units. Decimal, like mobile data bundles and the browser's DevTools:
// 1 kB = 1,000 bytes (not 1,024), 1 MB = 1,000,000 bytes, 1 GB = 1,000,000,000 bytes.
const KB = 1_000;
const GB = 1_000_000_000;

// BLOCK B — Bytes → short text for people: 512 → "512 B", 182400 → "182.4 kB", 1250000 → "1.25 MB".
// Anything that is not a positive number shows as "0 B".
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const whole = Math.round(bytes);
  if (whole < KB) return `${whole} B`;

  // Round first, then check the size, so 999,999 bytes shows "1.00 MB", never "1000.0 kB".
  // kB with 1 decimal: count tenths of a kB (100 bytes each), round, divide by 10.
  const kilobytes = Math.round(whole / 100) / 10;
  if (kilobytes < 1000) return `${kilobytes.toFixed(1)} kB`;

  // MB with 2 decimals: count hundredths of a MB (10,000 bytes each), round, divide by 100.
  const megabytes = Math.round(whole / 10_000) / 100;
  if (megabytes < 1000) return `${megabytes.toFixed(2)} MB`;

  // GB with 2 decimals: hundredths of a GB are 10,000,000 bytes each.
  const gigabytes = Math.round(whole / 10_000_000) / 100;
  return `${gigabytes.toFixed(2)} GB`;
}

// BLOCK C — How many visits like this one fit in 1 GB of mobile data? Rounded down.
// 200,000 bytes → 5,000 visits. A visit heavier than 1 GB → 0.
// Returns null when there is nothing to divide by: 0 bytes (nothing measured yet), or not a number.
export function visitsPerGigabyte(bytes: number): number | null {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  return Math.floor(GB / bytes);
}

// BLOCK D — Add up the bytes of a visit from the browser's timing entries.
// The page script passes the entries of performance.getEntriesByType('navigation') and
// performance.getEntriesByType('resource') (as PerformanceResourceTiming[]), or plain objects
// with the same two fields.
export type TimingEntry = {
  transferSize?: number; // bytes that crossed the network, headers included; 0 if it came from the cache
  encodedBodySize?: number; // the compressed body, known even when it came from the cache
};

export function sumTransferBytes(entries: TimingEntry[]): number {
  let total = 0;
  for (const entry of entries) {
    const transfer = cleanBytes(entry.transferSize);
    // transferSize 0 means the file came from the cache and crossed no network this time.
    // Count its compressed body instead: that is what a first visit pays for.
    // (A file from another site that hides its timing reports 0 for both, so it counts as 0.)
    total += transfer > 0 ? transfer : cleanBytes(entry.encodedBodySize);
  }
  return total;
}

// A missing, negative or broken value counts as 0.
function cleanBytes(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return value;
}
