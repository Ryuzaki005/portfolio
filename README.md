# Gineston Djihinto: portfolio, version 4

The portfolio of a junior web developer who builds real web apps by directing AI tools, tests what they write, and can explain every block of the code. Every claim on the site links to its proof: the live app, the public repository, the test files and the commits.

The design is called **Indigo Patchwork**. Each section is a quilt of squares cut from the indigo cloth of the shirt in the portrait, with dark seams between them. Yellow is used only for actions and proof.

## What is on the site

| Page | What it shows |
| --- | --- |
| `/` | The first screen (portrait, what I do, the two live apps), each app with a demo, how I direct AI, a real file read block by block, skills in three groups, the cyber lab, earlier work, contact |
| `/work/duebook/` | Duebook's case file: five steps from brief to ship, the demo, a file read block by block, questions, safety, known limits, commits and test files |
| `/work/health-check/` | The same case file for Website Health Check |
| Any other address | A 404 page in the same style |

The two demos run real rules from the apps, ported to the browser and tested here:

- **Duebook's reminder rule:** something must be owed, reminders only between 8:00 and 19:00, at least 3 days between two reminders, at most 4 in 30 days, and the exact WhatsApp message the app prepares.
- **Website Health Check's address guard:** the eight rules that stop the checker from being pointed at private machines (SSRF), in the original order, with the browser's own URL parser.

The footer measures what the visit weighed, in the visitor's own browser, and how many such visits fit in 1 GB of mobile data.

## Commands

Node 22.22 or newer is required.

| Command | What it does |
| --- | --- |
| `npm install` | Install Astro and Vitest |
| `npm run dev` | Development server with live reload, on http://localhost:4321 |
| `npm test` | Run the tests once (`npm run test:watch` keeps them running) |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve `dist/` with Astro's preview server |
| `node tools/serve.mjs` | Serve `dist/` with the security headers of `netlify.toml`, on http://localhost:4329 |
| `node tools/check.mjs [outDir] [--external]` | Check the built site like a visitor would (see below) |
| `node tools/screenshot.mjs <url> <out.png> [width] [height] [--full] [--mobile]` | Take one screenshot in headless Chrome |

### Checking the built site

```bash
npm run build && node tools/check.mjs docs/shots/v1
```

`check.mjs` starts the local server with the real headers, opens every page in headless Chrome at desktop and phone sizes, then stops everything it started. It writes screenshots and a `report.json` with:

- console errors, including Content Security Policy violations;
- per page: one `h1`, no skipped heading level, no duplicate id, no image without `alt`, no unnamed control, no positive `tabindex`, no sideways scroll, no tap target under 40px;
- where keyboard focus lands after 1 and 7 presses of Tab, with screenshots of the focus ring;
- the answers of both demos for a set of inputs;
- the weight of a first visit, raw and gzipped;
- the status of every internal link, and of external links with `--external`.

The tools need no package: Node 22 has `fetch` and `WebSocket` built in, and they drive Google Chrome through the DevTools protocol. On a system other than macOS, change `CHROME` in BLOCK A of `check.mjs` (and in `screenshot.mjs`).

## How the code is organised

```
src/
  layouts/Base.astro    the frame of every page: head tags, skip link, top bar, footer
  pages/                index.astro (home), work/[slug].astro (one case file per app), 404.astro
  components/           one component per section; demos/ holds the two demos
  data/                 every fact on the site: site, projects, method, skills, cyber, archive
  data/code/            copies of the two source files read block by block (.txt, so nothing runs them)
  lib/                  pure, tested functions: the two ported rules, the weight receipt, the block cutter
  styles/global.css     tokens, the quilt, buttons, motifs, demos
  assets/               the two portraits (resized to AVIF and WebP at build time)
public/                 the fonts with their licence, the four motif tiles, favicon, robots.txt
tools/                  serve, screenshot and check scripts
```

Every file is split into commented blocks, `// BLOCK A — what this block does`, in scripts, markup and styles alike.

## Changing a fact

Facts live in `src/data/`. Change them there, never in a component, then run `npm test`, `npm run build` and `node tools/check.mjs`.

- **Tests of an app:** `testFiles` and `testCount` in `projects.ts`. A test fails if the files do not add up to `testCount`, or if a step writes another number. The totals on the first screen and in the page description are computed.
- **A new commit:** add it to `commits` in `projects.ts`. The dates shown on the site follow.
- **The file read block by block:** copy the source file again into `src/data/code/`, update `code.commit` in `projects.ts`, and keep one note per block. A test fails if a block has no note, or a note has no block.
- **Email, links, what I am looking for:** `site.ts`.
- **The Health Check grade of my own two apps:** `selfGrade` in `cyber.ts`: the letter, the score out of 100, the day of the check and, below an A, the reason (shown once when two apps share it). Write a grade only after running the Health Check on the live app. A test fails if a grade has no score, no real day, a letter that does not match its score, or no reason below an A.

## Security, weight and access

- Static HTML only: no backend, no cookies, no tracking, no request to another site. The fonts are self-hosted.
- No inline script or style anywhere (`inlineStylesheets: 'never'` and `assetsInlineLimit: 0` in `astro.config.mjs`), so the Content Security Policy in `netlify.toml` can stay strict: everything from `'self'`, and `frame-ancestors 'none'`. The same file sets `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and the cache rules.
- Weight, measured on 15 December 2026: the first screen loads 16 files, 115.3 kB gzipped; the whole home page, scrolled to the end, 137.6 kB gzipped.
- Access: a skip link, a visible focus ring, labelled controls, links and buttons outside running text at least 44px tall on a phone, and one entrance animation on the first screen, removed for visitors who ask for reduced motion.

## Versions

Astro is pinned to 7.4.1 because this machine runs Node 22.22.2, and Astro 7.5 needs Node 22.23.4 or newer. Upgrade Node first, then Astro.

## Hosting

Live at https://gineston-djihinto.netlify.app. Netlify builds the site from `main` on every push, with the settings and security headers of `netlify.toml`; another host needs the same headers. Once there is a domain of my own, set `site` in `astro.config.mjs` and add a link-preview image (`og:image`) in `Base.astro`.

## Credits

- **Portraits:** my own photos, redone with ChatGPT (background, light and skin retouching), and checked against the originals.
- **Cloth patterns:** drawn for this site, after the patterns of my indigo adire-style shirt.
- **Fonts:** Big Shoulders and Atkinson Hyperlegible (Next and Mono), under the SIL Open Font License (`public/fonts/LICENSE.md`).
- **Code:** written by directing Claude Code, then tested and read block by block.

## Files kept on this computer

`docs/` (research, design proposals, the fact sheet and the check screenshots), `GUIDE.md` (my reading guide, in French) and `PRODUCT.md` (the design brief) are listed in `.gitignore`.
