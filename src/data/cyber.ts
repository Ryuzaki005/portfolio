// CYBER LAB: what I applied, what I study, what I have not done.
// Rule: a beginner says so. No certificate, rank or job is claimed.

// BLOCK A — Security work you can read in my own code
const whc = 'https://github.com/Ryuzaki005/website-health-check/blob/main/';
const duebook = 'https://github.com/Ryuzaki005/duebook/blob/main/';

export const applied = [
  {
    text: 'An SSRF guard: private networks, unusual ports and DNS rebinding are refused.',
    where: 'ssrf.ts in the Health Check',
    href: `${whc}src/lib/ssrf.ts`,
  },
  {
    text: 'An address check that refuses javascript: links and hidden logins.',
    where: 'url.ts in the Health Check',
    href: `${whc}src/lib/url.ts`,
  },
  {
    text: 'Security header checks: HSTS, CSP, clickjacking, nosniff, Referrer-Policy, Permissions-Policy.',
    where: 'headers.ts in the Health Check',
    href: `${whc}src/lib/checks/headers.ts`,
  },
  {
    text: 'A strict Content Security Policy for the Health Check itself, with a new nonce for every page view.',
    where: 'securityHeaders.ts in the Health Check',
    href: `${whc}src/lib/securityHeaders.ts`,
  },
  {
    text: 'SPF and DMARC email checks, through DNS over HTTPS.',
    where: 'email.ts in the Health Check',
    href: `${whc}src/lib/checks/email.ts`,
  },
  {
    text: 'A strict Content Security Policy for Duebook: only its own files may load, and a test keeps Netlify and Vercel in step.',
    where: 'netlify.toml in Duebook',
    href: `${duebook}netlify.toml`,
  },
  {
    text: 'A formula guard on CSV exports, so a spreadsheet never runs a cell as code.',
    where: 'exportRows.ts in Duebook',
    href: `${duebook}src/domain/exportRows.ts`,
  },
];

// BLOCK B — What I am studying
export const studying = {
  course: 'EC-Council Certified Cybersecurity Technician (CCT)',
  school: 'IPMC, Ghana',
  cohort: '2026 cohort',
  labs: 'Labs run in an isolated virtual lab, never on real targets.',
  status: 'The final project is in progress.',
};

// BLOCK C — What I have not done yet, said plainly
export const notYet = [
  'I have no certificate yet.',
  'I do not run penetration tests for anyone: that needs written permission, and more experience than I have.',
  'I do not call myself a security engineer.',
];

// BLOCK D — The Health Check grade of my own apps, measured on the live sites
// Fill a grade only after running the Health Check on the live app. The Cyber lab section then shows
// the letter, the score, the day of the check and, below an A, the reason (components/CyberSection.astro).
// Two apps with the same reason show it once.
export interface SelfGrade {
  grade: 'A' | 'B' | 'C' | 'D' | 'F'; // the letter the Health Check gave (it never gives an E)
  score: number; // its score, out of 100
  measured: string; // the day of the check, written YYYY-MM-DD
  why: string; // below an A: what keeps the grade there, in plain words ('' for an A)
}

// The reason both apps share: they live on netlify.app addresses, where only Netlify can add email records
const onNetlifyAddress =
  "All 13 web checks pass, and only the two email checks fail: SPF and DMARC, the records that tell inboxes to refuse mail faking a site's address. On a netlify.app address only Netlify can add those records, so an A needs a domain of my own.";

export const selfGrade: { duebook: SelfGrade | null; healthCheck: SelfGrade | null } = {
  // Run on 15 December 2026 at 05:49 UTC, once its security headers were live: 13 checks pass, the two email checks fail.
  duebook: { grade: 'B', score: 80, measured: '2026-12-15', why: onNetlifyAddress },
  // Run first at 05:17 UTC, then again at 05:49 UTC once the IPv6 fix was live: the same 13 checks pass.
  healthCheck: { grade: 'B', score: 80, measured: '2026-12-15', why: onNetlifyAddress },
};
