// PROJECTS: the two case files, with their proof.
// Facts checked on 15 December 2026 (notes kept locally in docs/facts/CASE_FACTS.md): test counts from a real
// test run, commits from `git log` and GitHub, links answered 200.
// Rule: nothing here is invented. If a fact is not in the repositories, it is not on the site.

// BLOCK A — The shape of a case file
export type Link = { label: string; href: string };
export type Commit = { hash: string; date: string; subject: string };
export type Step = { title: string; text: string; proof: Link[] };
export type Question = { q: string; a: string; where: string };
export type Safety = { title: string; text: string; where: string };
export type BlockNote = { id: string; title: string; explain: string; without: string };

export type Project = {
  slug: string;
  name: string;
  shortName: string;
  // The cloth pattern that stands for this app on every page (see /public/motifs)
  motif: 'leaves' | 'lattice' | 'stripes' | 'dots';
  tileLine: string;
  line: string;
  audience: string;
  stack: string[];
  live: string;
  repo: string;
  testCount: number;
  testFiles: { path: string; count: number }[];
  commits: Commit[];
  steps: Step[];
  questions: Question[];
  limits: string[];
  safety: Safety[];
  code: { file: string; commit: string; intro: string; notes: BlockNote[] };
};

// BLOCK B — Small helpers that build GitHub links from a repository address
const commitLink = (repo: string, hash: string) => `${repo}/commit/${hash}`;
const fileLink = (repo: string, path: string) => `${repo}/blob/main/${path}`;

// BLOCK C — Duebook
const duebookRepo = 'https://github.com/Ryuzaki005/duebook';

const duebook: Project = {
  slug: 'duebook',
  name: 'Duebook',
  shortName: 'Duebook',
  motif: 'leaves',
  tileLine: 'A credit book for small shops in Ghana. Works offline, on the phone.',
  line: 'A credit book for small shops in Ghana. Every credit or payment becomes a polite WhatsApp message, so the shop and the customer see the same numbers.',
  audience: 'Small shop owners who sell on credit. It works offline, on the phone, with no account and no server.',
  stack: ['React 19', 'TypeScript', 'Vite', 'Dexie (IndexedDB)', 'Offline PWA', 'Tailwind CSS 4', 'Vitest'],
  live: 'https://duebook-gino.netlify.app',
  repo: duebookRepo,
  testCount: 35,
  testFiles: [
    { path: 'src/domain/ledger.test.ts', count: 10 },
    { path: 'src/domain/messages.test.ts', count: 11 },
    { path: 'src/domain/statement.test.ts', count: 12 },
    { path: 'tools/headers.test.mjs', count: 2 },
  ],
  commits: [
    { hash: '893dd58', date: '2026-12-14', subject: 'feat: offline-first invoice and debt tracker (Duebook)' },
    { hash: '6b7df34', date: '2026-12-15', subject: 'feat: Duebook v2, a customer credit book for small shops in Ghana' },
    { hash: '4414b46', date: '2026-12-15', subject: 'chore: build settings for Netlify and Vercel' },
    { hash: 'd9a8686', date: '2026-12-15', subject: 'feat: security headers on Netlify and Vercel; negative amounts stay numbers in the CSV' },
  ],
  steps: [
    {
      title: 'The brief',
      text: 'Many small shops in Ghana sell on credit and keep the debts in a paper notebook. The idea: a credit book on the phone, where each entry becomes a message to the customer and the owner presses send.',
      proof: [{ label: 'The README', href: `${duebookRepo}#readme` }],
    },
    {
      title: 'The rules it never breaks',
      text: 'It never imports contacts, never messages anyone else, never sends a message on its own, never shames a debtor and never touches money.',
      proof: [{ label: 'What it never does, in the README', href: `${duebookRepo}#readme` }],
    },
    {
      title: 'The tests',
      text: '35 tests pin the rules down: a correction never erases the old amount, payments clear the oldest credit first, a reminder respects quiet hours and contains no threat, and both hosts send the same security headers.',
      proof: [
        { label: 'ledger.test.ts', href: fileLink(duebookRepo, 'src/domain/ledger.test.ts') },
        { label: 'messages.test.ts', href: fileLink(duebookRepo, 'src/domain/messages.test.ts') },
        { label: 'statement.test.ts', href: fileLink(duebookRepo, 'src/domain/statement.test.ts') },
        { label: 'headers.test.mjs', href: fileLink(duebookRepo, 'tools/headers.test.mjs') },
      ],
    },
    {
      title: 'Shipped',
      text: 'Version 1 was an invoice tracker. Version 2 turned it into a credit book for customers. Two more commits added the build settings for Netlify and Vercel, then security headers for both.',
      proof: [
        { label: 'Commit 893dd58', href: commitLink(duebookRepo, '893dd58') },
        { label: 'Commit 6b7df34', href: commitLink(duebookRepo, '6b7df34') },
        { label: 'Commit d9a8686', href: commitLink(duebookRepo, 'd9a8686') },
        { label: 'The live app', href: 'https://duebook-gino.netlify.app' },
      ],
    },
    {
      title: 'What I read',
      text: 'Every source file is split into commented blocks. I read them in passes and wrote my own control questions in French. Five of them are below, in English.',
      proof: [{ label: 'The ledger, block by block', href: fileLink(duebookRepo, 'src/domain/ledger.ts') }],
    },
  ],
  questions: [
    {
      q: 'A customer took 50, then 50 again, then paid 60. Since when do they owe money?',
      a: 'Since the date of the second credit. The 60 paid off the first credit completely and 10 of the second, because payments clear the oldest credit first.',
      where: 'owingSince, src/domain/ledger.ts, block D',
    },
    {
      q: 'Why is a correction a new entry instead of an edit?',
      a: 'So nobody can erase a trace. The customer sees the old amount, who changed it, when and why. It also makes merging the book from two phones safe.',
      where: 'correctEntry, src/db.ts, block C',
    },
    {
      q: 'At 19:30, why is the reminder button locked?',
      a: 'Quiet hours: no reminders before 8:00 or from 19:00. The screen says when it becomes possible: tomorrow at 8:00.',
      where: 'checkReminder, src/domain/reminderRules.ts, block B',
    },
    {
      q: 'Why does the customer statement need no server?',
      a: 'The statement is compressed into the link, after the #. Browsers never send that part of a link to a server.',
      where: 'src/domain/statement.ts, blocks C to E',
    },
    {
      q: 'Why is WhatsApp offered for some customers only?',
      a: 'Only when the customer has a phone number and the owner has recorded their consent.',
      where: 'CustomerPage.tsx, block B, and unsentEntries in ledger.ts, block F',
    },
  ],
  limits: [
    'No automatic sync between phones yet: the book moves from one phone to another as a file.',
    'A shared statement is a snapshot taken when it was sent, not a live page.',
    '"Shared on WhatsApp" means WhatsApp was opened. The app cannot know if the message was sent.',
    'It has not been tested with real shops yet; the demo uses invented customers only.',
  ],
  safety: [
    {
      title: 'Spreadsheet formula guard',
      text: 'The CSV export puts an apostrophe before any text cell that starts with =, +, - or @, so a spreadsheet never runs it as a formula. A plain negative amount, such as -12.00, stays a number.',
      where: 'toCsv, src/domain/exportRows.ts, block B',
    },
    {
      title: 'History that cannot be rewritten',
      text: 'Entries are only ever added. A correction is a new entry, and the same entry cannot be corrected twice.',
      where: 'correctEntry, src/db.ts, block C',
    },
    {
      title: 'Consent before any message',
      text: 'WhatsApp is offered only for customers whose consent date and method were recorded.',
      where: 'src/pages/CustomerPage.tsx, block B',
    },
    {
      title: 'Private statement links',
      text: 'The statement data lives after the # of the link, which browsers never send to a server, and the page asks search engines not to index it.',
      where: 'src/domain/statement.ts and src/pages/StatementPage.tsx, block A',
    },
  ],
  code: {
    file: 'src/domain/reminderRules.ts',
    commit: '6b7df34',
    intro: 'The file that decides when a shop owner may send a reminder. Two blocks: the limits, then the check.',
    notes: [
      {
        id: 'A',
        title: 'The limits, in one place',
        explain: 'Four numbers hold the whole policy: no reminders before 8:00 or from 19:00, at least 3 days between two reminders, at most 4 in 30 days.',
        without: 'The numbers would be scattered through the code, and changing one rule would mean hunting for every copy of it.',
      },
      {
        id: 'B',
        title: 'The check, in a fixed order',
        explain: 'Is anything owed? Is it daytime? Was the last reminder long enough ago? Is the owner under the monthly cap? Each "no" says why, and when a reminder becomes possible again.',
        without: 'An owner could send reminders at night or every day. That is how a polite tool turns into harassment.',
      },
    ],
  },
};

// BLOCK D — Website Health Check
const whcRepo = 'https://github.com/Ryuzaki005/website-health-check';

const healthCheck: Project = {
  slug: 'health-check',
  name: 'Website Health Check',
  shortName: 'Health Check',
  motif: 'lattice',
  tileLine: 'A plain-language check-up of any website: its security and its data cost.',
  line: 'Paste a website address and get a plain-language check-up of its security and its data cost, with the exact fix to send to the developer.',
  audience: 'Small businesses in West Africa, whose visitors pay for every megabyte of mobile data.',
  stack: ['Next.js 16', 'React 19', 'TypeScript', 'Node http, https and tls', 'Tailwind CSS 4', 'Vitest'],
  live: 'https://website-health-check-gino.netlify.app',
  repo: whcRepo,
  testCount: 55,
  testFiles: [
    { path: 'src/lib/checks/checks.test.ts', count: 17 },
    { path: 'src/lib/ssrf.test.ts', count: 10 },
    { path: 'src/lib/score.test.ts', count: 8 },
    { path: 'src/lib/url.test.ts', count: 6 },
    { path: 'src/lib/lighthouse.test.ts', count: 5 },
    { path: 'src/lib/securityHeaders.test.ts', count: 4 },
    { path: 'src/components/format.test.ts', count: 3 },
    { path: 'src/app/api/scan/route.test.ts', count: 2 },
  ],
  commits: [
    { hash: 'e25426b', date: '2026-12-14', subject: 'Initial commit from Create Next App' },
    { hash: '023f3df', date: '2026-12-14', subject: 'feat: website security and data-cost check-up' },
    { hash: '0762bf5', date: '2026-12-14', subject: 'feat: add Lighthouse technical details at the bottom of the report' },
    { hash: '9cd07de', date: '2026-12-14', subject: "chore: pin Netlify's Next.js adapter for deploys" },
    { hash: 'e379e76', date: '2026-12-14', subject: 'fix: read transferSize from PageSpeed network requests' },
    { hash: 'e966917', date: '2026-12-14', subject: 'feat: own favicon (pulse line) instead of the Next.js default' },
    { hash: '9d28b45', date: '2026-12-14', subject: 'feat: favicon.ico from the new pulse icon' },
    { hash: 'abd20f4', date: '2026-12-15', subject: 'feat: strict CSP with a per-request nonce, and security headers on the app itself' },
    { hash: '0b8a388', date: '2026-12-15', subject: 'fix: block three old IPv6 forms in the SSRF guard, and say why a scan is refused' },
  ],
  steps: [
    {
      title: 'The brief',
      text: 'A business owner cannot read a security scanner. The idea: a check-up in plain words, graded from A to F, that also weighs the page in data cost.',
      proof: [{ label: 'The README', href: `${whcRepo}#readme` }],
    },
    {
      title: 'The rules it never breaks',
      text: 'It reads only what any browser receives, plus public DNS records. It never scans ports, guesses passwords or tests for vulnerabilities: that needs written permission.',
      proof: [{ label: 'The README', href: `${whcRepo}#readme` }],
    },
    {
      title: 'The tests',
      text: "55 tests cover the header checks, the grade, the address cleaning, the guard that stops the checker from being turned against private networks, and the app's own security headers.",
      proof: [
        { label: 'checks.test.ts', href: fileLink(whcRepo, 'src/lib/checks/checks.test.ts') },
        { label: 'ssrf.test.ts', href: fileLink(whcRepo, 'src/lib/ssrf.test.ts') },
        { label: 'url.test.ts', href: fileLink(whcRepo, 'src/lib/url.test.ts') },
        { label: 'securityHeaders.test.ts', href: fileLink(whcRepo, 'src/lib/securityHeaders.test.ts') },
      ],
    },
    {
      title: 'Shipped',
      text: 'Nine commits, on 14 and 15\u00a0December 2026: the core check-up, a Lighthouse panel, a deploy fix for Netlify, a fix for reading page weight from PageSpeed, its own icon, a strict Content Security Policy for the app itself, then a fix that closes three IPv6 gaps in the SSRF guard.',
      proof: [
        { label: 'Commit 023f3df', href: commitLink(whcRepo, '023f3df') },
        { label: 'Commit e379e76', href: commitLink(whcRepo, 'e379e76') },
        { label: 'Commit abd20f4', href: commitLink(whcRepo, 'abd20f4') },
        { label: 'Commit 0b8a388', href: commitLink(whcRepo, '0b8a388') },
        { label: 'The live app', href: 'https://website-health-check-gino.netlify.app' },
      ],
    },
    {
      title: 'What I read',
      text: 'The address cleaning and the SSRF guard are split into blocks. I wrote a control question for each block, in French. Five are below, in English.',
      proof: [{ label: 'The SSRF guard, block by block', href: fileLink(whcRepo, 'src/lib/ssrf.ts') }],
    },
  ],
  questions: [
    {
      q: 'Which block stops javascript:alert(1)?',
      a: 'Block F of url.ts. Only http and https addresses get through.',
      where: 'normalizeUrl, src/lib/url.ts, block F',
    },
    {
      q: 'Why refuse https://user:pass@example.com?',
      a: 'Everything before the @ is a login; the site comes after it. https://mybank.com@evil.com really goes to evil.com: the trick is used to deceive people.',
      where: 'src/lib/url.ts, block F',
    },
    {
      q: 'Why check the IP address again at connection time?',
      a: 'A domain name can point somewhere else between the first check and the connection. That is DNS rebinding. The second check happens at the moment of connecting.',
      where: 'safeLookup, src/lib/ssrf.ts, block D',
    },
    {
      q: 'Why block port 8080 and the other ports?',
      a: 'To stop anyone using the checker to probe internal services such as databases or admin panels. Public websites use port 80 or 443.',
      where: 'assertSafeUrl, src/lib/ssrf.ts, block C',
    },
    {
      q: 'What is 169.254.169.254?',
      a: 'The cloud metadata address, which can hand out credentials. It is the classic target of an SSRF attack, and it sits inside the blocked 169.254.0.0/16 range.',
      where: 'src/lib/ssrf.ts, block A',
    },
  ],
  limits: [
    'The page weight is a minimum: files loaded later by JavaScript are missed unless a Google PageSpeed key is set.',
    'The Lighthouse panel needs that key. Without it, Google refuses the request and the panel says so.',
    'Addresses with a port, such as example.com:8080, are refused on purpose.',
    'The limit of 5 checks per minute lives in memory, so it resets when the server restarts.',
  ],
  safety: [
    {
      title: 'SSRF guard',
      text: 'Before any request: http and https only, ports 80 and 443 only, no localhost, .local or .internal, no private IP address.',
      where: 'assertSafeUrl, src/lib/ssrf.ts, block C',
    },
    {
      title: 'DNS rebinding check',
      text: 'Every IP address the name resolves to is checked again at the moment of connecting. One private address and the request stops.',
      where: 'safeLookup, src/lib/ssrf.ts, block D',
    },
    {
      title: 'Redirects re-checked',
      text: 'At most 5 redirects, and each new address goes through the same guard. Requests stop after 8 seconds or 3 MB.',
      where: 'fetchFollow, src/lib/http.ts, block E',
    },
    {
      title: 'Abuse limit and secrets',
      text: '5 checks per visitor per minute. The Google API key lives in the host settings, never in the code.',
      where: 'src/lib/rateLimit.ts and netlify.toml',
    },
  ],
  code: {
    file: 'src/lib/url.ts',
    commit: '023f3df',
    intro: 'Step 1 of every check: clean the address the visitor typed, or refuse it. Seven blocks.',
    notes: [
      {
        id: 'A',
        title: 'Its own error type',
        explain: 'A named error for "the visitor typed a bad address", so the API route can answer with a clear message instead of a crash report.',
        without: 'Every bad address would look like a bug on the server.',
      },
      {
        id: 'B',
        title: 'Spot a protocol',
        explain: 'A pattern that tells whether the text already starts with a protocol, such as https:, ftp: or javascript:.',
        without: 'Block D could not tell "example.com" apart from "ftp://example.com".',
      },
      {
        id: 'C',
        title: 'Trim, refuse an empty field',
        explain: 'Removes the spaces around the text and stops at once with a plain message if nothing was typed.',
        without: 'An empty field would reach the parser and fail with a vague error.',
      },
      {
        id: 'D',
        title: 'Add https:// when missing',
        explain: 'People type "example.com". Like a browser, the code adds https:// in front.',
        without: 'The most common way of typing an address would be refused as invalid.',
      },
      {
        id: 'E',
        title: 'Let the real parser decide',
        explain: 'The built-in URL parser decides whether this is a real address, with the same rules browsers use, instead of a home-made regular expression.',
        without: 'A hand-written check would accept broken addresses or refuse odd but valid ones.',
      },
      {
        id: 'F',
        title: 'The security rules',
        explain: 'Only http and https pass, which stops javascript: and file:. A username or password before the @ is refused too, because https://mybank.com@evil.com really goes to evil.com.',
        without: 'The checker could be pointed at other protocols, and deceptive addresses would pass.',
      },
      {
        id: 'G',
        title: 'Return one clean spelling',
        explain: 'Returns the normalised address, with a lowercase host and a trailing slash.',
        without: 'The same site could be checked twice under two spellings.',
      },
    ],
  },
};

// BLOCK E — The list every page uses, in the order they appear
export const projects: Project[] = [duebook, healthCheck];

export function getProject(slug: string): Project {
  const found = projects.find((p) => p.slug === slug);
  if (!found) throw new Error(`Unknown project: ${slug}`);
  return found;
}

// BLOCK F — The dates of a project's commits, written for people:
// "14 Dec 2026", or "14 to 15 Dec 2026" when they span several days.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function commitDates(project: Project): string {
  const days = project.commits.map((c) => c.date).sort();
  const [y1, m1, d1] = days[0].split('-').map(Number);
  const [y2, m2, d2] = days[days.length - 1].split('-').map(Number);
  const full = (y: number, m: number, d: number) => `${d} ${MONTHS[m - 1]} ${y}`;
  if (days[0] === days[days.length - 1]) return full(y1, m1, d1);
  if (y1 === y2 && m1 === m2) return `${d1} to ${d2} ${MONTHS[m2 - 1]} ${y2}`;
  return `${full(y1, m1, d1)} to ${full(y2, m2, d2)}`;
}
