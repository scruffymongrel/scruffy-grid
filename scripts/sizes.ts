// Prints the size of each built entry point: raw, gzip and Brotli.
import { readFileSync } from "node:fs";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const files = ["dist/scruffy-grid.js", "dist/scruffy-grid-portable.js"];

for (const file of files) {
  const source = readFileSync(file);
  const gzip = gzipSync(source, { level: 9 });
  const brotli = brotliCompressSync(source, {
    params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
  });
  const pad = (bytes: number): string => String(bytes).padStart(5);
  console.log(
    `${file.padEnd(32)} ${pad(source.length)} B   gzip ${pad(gzip.length)} B   brotli ${pad(brotli.length)} B`,
  );
}
