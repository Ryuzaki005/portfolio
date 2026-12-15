import { describe, expect, it } from 'vitest';
import { selfGrade, type SelfGrade } from './cyber';

// These tests guard the Health Check grade shown in the Cyber lab: a letter never appears without
// its score, a real day and, below an A, the reason.

// BLOCK A — Each grade that is filled in
describe('self grade', () => {
  const grades = Object.values(selfGrade).filter((g): g is SelfGrade => g !== null);

  it('gives each grade a score out of 100 and a real day', () => {
    for (const g of grades) {
      expect(g.score).toBeGreaterThanOrEqual(0);
      expect(g.score).toBeLessThanOrEqual(100);
      expect(g.measured).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${g.measured}T00:00:00Z`).toISOString().slice(0, 10)).toBe(g.measured);
    }
  });

  // The same thresholds as BLOCK B of src/lib/score.ts in the Health Check
  it('writes the letter the Health Check gives for that score', () => {
    const letter = (score: number) =>
      score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
    for (const g of grades) expect(g.grade).toBe(letter(g.score));
  });

  it('says what keeps a grade below an A', () => {
    for (const g of grades) if (g.grade !== 'A') expect(g.why.trim()).not.toBe('');
  });
});
