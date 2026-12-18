#!/usr/bin/env node
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, "..", "dist", "index.js");

if (!existsSync(entry)) {
  console.error(
    "Energytropy is not built yet. Run `npm install` then `npm run build`, or use `npm run dev -- <command>`.",
  );
  process.exit(1);
}

await import(pathToFileURL(entry).href);
