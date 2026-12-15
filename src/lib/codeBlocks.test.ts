import { describe, expect, it } from 'vitest';
import { splitBlocks } from './codeBlocks';
import urlSource from '../data/code/whc-url.ts.txt?raw';
import reminderSource from '../data/code/duebook-reminderRules.ts.txt?raw';

describe('splitBlocks', () => {
  // BLOCK A — The two real files the site shows, cut where their blocks start
  it('cuts the Health Check address check into a header and blocks A to G', () => {
    const parts = splitBlocks(urlSource);
    expect(parts.map((p) => p.id)).toEqual([null, 'A', 'B', 'C', 'D', 'E', 'F', 'G']);
  });

  it('cuts the Duebook reminder rules into a header and blocks A and B', () => {
    const parts = splitBlocks(reminderSource);
    expect(parts.map((p) => p.id)).toEqual([null, 'A', 'B']);
  });

  // BLOCK B — Small made-up files: line numbers, comment lines, blank lines
  it('keeps the line numbers of the real file', () => {
    const parts = splitBlocks('// header\n\n// BLOCK A — first\nconst a = 1;\n');
    expect(parts[1].lines[0]).toEqual({ n: 3, text: '// BLOCK A — first', comment: true });
    expect(parts[1].lines[1].n).toBe(4);
  });

  it('marks comment lines and drops blank lines at the end of a part', () => {
    const parts = splitBlocks('const x = 1;\n\n\n// BLOCK A — next\n');
    expect(parts[0].lines).toEqual([{ n: 1, text: 'const x = 1;', comment: false }]);
  });

  // BLOCK C — Nothing is lost: every non-blank line of the real file is still shown
  it('loses no line of code', () => {
    const parts = splitBlocks(urlSource);
    const kept = parts.flatMap((p) => p.lines).filter((l) => l.text.trim() !== '').length;
    const real = urlSource.split('\n').filter((l) => l.trim() !== '').length;
    expect(kept).toBe(real);
  });
});
