// METHOD: how I direct AI, in the words the home page uses.
// Source: section 6 of my Health Check guide (the loop, the prompt, the traps), translated.

// BLOCK A — The loop, in order (a real sequence, so the steps are numbered)
export const loop = [
  {
    title: 'Give context',
    text: 'I paste the shared types, the tests for this step, and the line of the plan it belongs to.',
  },
  {
    title: 'Ask with one fixed prompt',
    text: 'Make these tests pass without touching them, split the code into named blocks, add no library without asking me.',
  },
  {
    title: 'Run the tests',
    text: 'Red: I paste the error back. Green: I move on to reading.',
  },
  {
    title: 'Read every block',
    text: 'Four passes over the file. A block I cannot name gets one question: what does it do, and what breaks without it?',
  },
  {
    title: 'Check, then commit',
    text: 'I look for the cheats listed below, then commit the step on its own.',
  },
];

// BLOCK B — The tools I work with
export const tools = ['Claude Code', 'Codex (OpenAI)', 'DeepSeek', 'Qwen (Alibaba)', 'Kimi (Moonshot AI)', 'MiMo (Xiaomi)'];

// BLOCK C — The prompt I start from, translated from my guide
export const promptTemplate = `Project: Website Health Check (Next.js, TypeScript, Vitest).
Here is the shared contract (src/lib/types.ts): [paste]
Here are the tests to pass (src/lib/XXX.test.ts): [paste]

Write src/lib/XXX.ts so that every test passes.
Rules:
- Do not change the tests or types.ts.
- Split the function into blocks, each announced by a comment
  "// BLOCK A — what the block does".
- No new library without asking me.
- Error messages in plain English, for a non-technical business owner.
Then explain each block in one sentence, in French.`;

// BLOCK D — What I check before every commit: AI sometimes cheats without saying so
export const traps = [
  { title: 'A test was changed to make it pass', check: 'I read git diff on every test file.' },
  { title: 'A security check was removed', check: 'An "if … throw" guard that was in the way is gone.' },
  { title: 'A library was added', check: 'An npm install that nobody asked for.' },
  { title: 'A key or password is in the code', check: 'Keys live in .env.local, never in Git.' },
  { title: 'One huge file does everything', check: 'Each file should do one job.' },
  { title: 'Dead code', check: 'Functions that nothing imports.' },
];
