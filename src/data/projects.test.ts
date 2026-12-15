import { describe, expect, it } from 'vitest';
import { commitDates, projects } from './projects';
import { sources } from './code';
import { splitBlocks } from '../lib/codeBlocks';

// These tests guard the facts on the site: if a number or a note drifts, the tests say so.

// BLOCK A — The numbers, notes and links of each case file
describe('project data', () => {
  it('adds up the test files to the test count shown on the site', () => {
    for (const p of projects) {
      expect(p.testFiles.reduce((sum, f) => sum + f.count, 0)).toBe(p.testCount);
    }
  });

  it('gives every block of the code snapshot a note, and no note without a block', () => {
    for (const p of projects) {
      const blockIds = splitBlocks(sources[p.slug]).map((part) => part.id).filter((id) => id !== null);
      expect(p.code.notes.map((n) => n.id)).toEqual(blockIds);
    }
  });

  it('keeps five steps and five questions per case file', () => {
    for (const p of projects) {
      expect(p.steps).toHaveLength(5);
      expect(p.questions).toHaveLength(5);
    }
  });

  it('writes the same test count in the steps as in the facts', () => {
    for (const p of projects) {
      for (const step of p.steps) {
        for (const match of step.text.matchAll(/(\d+) tests\b/g)) expect(Number(match[1])).toBe(p.testCount);
      }
    }
  });

  it('links only to https addresses', () => {
    const links = projects.flatMap((p) => [p.live, p.repo, ...p.steps.flatMap((s) => s.proof.map((l) => l.href))]);
    for (const href of links) expect(href.startsWith('https://')).toBe(true);
  });
});

// BLOCK B — Commit dates, written for people (on made-up commits, so new real commits never break them)
describe('commitDates', () => {
  const withDates = (...dates: string[]) => ({
    ...projects[0],
    commits: dates.map((date, i) => ({ hash: String(i), date, subject: 'example' })),
  });

  it('writes one day once', () => {
    expect(commitDates(withDates('2026-12-14', '2026-12-14'))).toBe('14 Dec 2026');
  });

  it('writes a span inside one month compactly', () => {
    expect(commitDates(withDates('2026-12-15', '2026-12-14'))).toBe('14 to 15 Dec 2026');
  });

  it('writes both dates in full across months', () => {
    expect(commitDates(withDates('2026-11-30', '2026-12-02'))).toBe('30 Nov 2026 to 2 Dec 2026');
  });
});
