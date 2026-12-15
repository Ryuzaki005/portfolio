// CODE BLOCKS: cut a source file into the blocks its comments announce.
// A block starts at a line like "// BLOCK A — what the block does" and runs
// until the next such line. The lines before the first block are the header.

// BLOCK A — The shape of the result
export type CodeLine = { n: number; text: string; comment: boolean };
export type CodePart = { id: string | null; lines: CodeLine[] };

// BLOCK B — How a block comment and a plain comment look
const BLOCK_START = /^\s*\/\/\s*BLOCK\s+([A-Z])\b/;
const COMMENT = /^\s*\/\//;

// BLOCK C — Walk the lines once, starting a new part at each block comment.
// Line numbers stay those of the real file, so they match GitHub.
export function splitBlocks(source: string): CodePart[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const parts: CodePart[] = [];
  let current: CodePart = { id: null, lines: [] };

  lines.forEach((text, index) => {
    const match = BLOCK_START.exec(text);
    if (match) {
      parts.push(current);
      current = { id: match[1], lines: [] };
    }
    current.lines.push({ n: index + 1, text, comment: COMMENT.test(text) });
  });
  parts.push(current);

  // BLOCK D — Drop blank lines at the end of each part, then drop empty parts
  for (const part of parts) {
    while (part.lines.length && part.lines[part.lines.length - 1].text.trim() === '') part.lines.pop();
  }
  return parts.filter((part) => part.lines.length > 0);
}
