// @ts-check
// BLOCK A — Astro configuration
// A static site: every page is built to plain HTML in dist/.
import { defineConfig } from 'astro/config';

export default defineConfig({
  // The final domain is not chosen yet. Set it here once it is, for canonical links.
  // site: 'https://example.com',
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    // BLOCK B — Strict CSP support
    // Keep every stylesheet in a file of its own, so the Content Security Policy
    // can forbid inline styles and scripts.
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      // Never turn small files into inline data URLs: scripts, fonts and images
      // stay real files served from this site ('self' in the CSP).
      assetsInlineLimit: 0,
    },
  },
});
