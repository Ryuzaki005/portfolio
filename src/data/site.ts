// SITE FACTS: who the site is about and how to reach him.
// Every page reads from here, so a change (a new email, a domain) happens once.
import { projects } from './projects';

// BLOCK A — Identity and contact
export const site = {
  name: 'Gineston Djihinto',
  email: 'ginestonjihinto@gmail.com',
  github: 'https://github.com/Ryuzaki005',
  githubHandle: 'Ryuzaki005',
  linkedin: 'https://www.linkedin.com/in/gineston-djihinto-046548220/',
  // Ghana keeps GMT all year (no summer time).
  basedIn: 'Based in Ghana, on GMT all year',
  // "Conversational" is the level written on my CV (chosen 12 December 2026).
  languages: 'French, and English (conversational)',
  lookingFor: 'a remote junior web developer role, or freelance web projects',
};

// BLOCK B — Headline numbers, computed from the project data so they never drift
export const totals = {
  liveApps: projects.length,
  tests: projects.reduce((sum, p) => sum + p.testCount, 0),
};

// BLOCK C — Small numbers written as words, for the start of a sentence
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export const inWords = (n: number) => WORDS[n] ?? String(n);

// BLOCK D — Text used in the page head (search results and link previews), built from the numbers above
export const meta = {
  title: 'Gineston Djihinto: real web apps, built by directing AI',
  description: `Junior web developer in Ghana. ${inWords(totals.liveApps)} live apps, ${totals.tests} automated tests and public code, built by directing AI tools, then tested and explained block by block.`,
};
