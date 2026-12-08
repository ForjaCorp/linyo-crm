import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = "apps/web/src";
const forbiddenColor =
  /\b(?:slate|gray|zinc|red|emerald|amber|green|yellow|blue|purple|orange)-\d+\b|\b(?:bg|text|border|ring|from|to|via)-brand-[\w-]+\b|\btext-white\b|\bbg-black\b/;
const forbiddenSize =
  /\btext-xs\b|text-\[(?:(?:[0-9]|1[0-3])(?:\.\d+)?px|0\.(?:[0-7]\d*|8(?:[0-6]\d*)?)rem)\]|font-size\s*:\s*(?:(?:[0-9]|1[0-3])(?:\.\d+)?px|0\.(?:[0-7]\d*|8(?:[0-6]\d*)?)rem)\b/;
const hex = /#[\da-f]{3,8}\b/i;
const failures = [];

async function visit(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) await visit(file);
    else if (/\.(?:tsx|css)$/.test(entry.name) && file !== `${root}/app/globals.css`) {
      const source = await readFile(file, "utf8");
      for (const [rule, pattern] of [
        ["hard-coded color", hex],
        ["Tailwind palette color", forbiddenColor],
        ["text below 14px", forbiddenSize],
      ]) {
        if (pattern.test(source)) failures.push(`${file}: ${rule}`);
      }
    }
  }
}

await visit(root);
if (failures.length) {
  console.error(`UI token check failed:\n${failures.map((item) => `- ${item}`).join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("UI token check passed.");
}
