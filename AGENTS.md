# Agent rules

- pnpm only: `pnpm install`, `pnpm add -D <pkg>`, `pnpm run <script>`, `pnpm exec <bin>`. Never npm, npx, yarn, bun or bunx, and never commit their lockfiles.
- Node is pinned by pnpm (`devEngines.runtime`).
- One TypeScript: tsrs. Never add the `typescript` package. Typecheck with `pnpm exec tsrs -p src` (browser code) and `pnpm exec tsrs -p .` (configs, scripts, tests); `vp check` does both.
- TypeScript is erasable-only: no enums, namespaces, parameter properties or decorators. `src` also uses `isolatedDeclarations`, so every export needs explicit types: that is how `vp pack` emits `.d.ts` files without the `typescript` package.
- Relative imports carry the `.ts` extension; lint enforces it.
- Versions live in the `catalog:` of pnpm-workspace.yaml. vite-plus, its vite core, vitest and tsrs move together.
- Layout: `src/` holds the two elements, each a self-contained file with no imports. Keep them that way: the point is that either can be used alone. `index.html` is the demo (`pnpm run dev`). `test/` drives a real Chrome.
- The two elements share a layout algorithm by duplication, on purpose. A change to one almost always belongs in the other; the tests run every case against both.
- Tests need a real browser, because the elements measure their children. `test/chrome.ts` finds one: `CHROME_PATH`, then the usual install locations, then `bbb engine path`. Assert on measured positions, not on inline styles.
- Size is a feature. `pnpm run build` prints each entry point's raw, gzip and Brotli size; if a change makes them bigger, say so and update the README.
- There is no `prepare` script, on purpose: pnpm refuses to install a git-hosted package that has one unless the consumer allowlists it. Git hooks are installed by hand with `pnpm run hooks`.
- Run `pnpm run check` before calling work done.

## Temporary workarounds

None.
