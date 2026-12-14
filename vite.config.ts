import { defineConfig } from "vite-plus";

export default defineConfig({
  // `vp staged` (the pre-commit hook) runs this on staged files.
  staged: { "*": "vp check --fix" },
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import"],
    rules: {
      // Relative imports carry their extension (`./server.ts`).
      "import/extensions": ["error", "always", { ignorePackages: true }],
    },
    options: { typeAware: true, typeCheck: true },
  },
  // Two self-contained entry points: import only the element you use.
  // `vp pack` builds the library; `vp dev` serves index.html, the demo.
  pack: {
    entry: {
      "scruffy-grid": "src/scruffy-grid.ts",
      "scruffy-grid-portable": "src/scruffy-grid-portable.ts",
    },
    format: "esm",
    platform: "browser",
    target: "es2022",
    tsconfig: "src/tsconfig.json",
    minify: true,
    dts: true,
    clean: true,
  },
  test: {
    include: ["test/**/*.test.ts"],
    // Each test file starts Chrome and a dev server.
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
