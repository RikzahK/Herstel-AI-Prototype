// Post-build security check: no secret and no Gemini server code may be present in browser-served assets.
// Usage: GEMINI_API_KEY=<any sentinel> npm run build && node scripts/check-no-secrets-in-bundle.mjs
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? ".output/public";
if (!existsSync(dir)) { console.error(`Build output not found: ${dir}. Run the build first.`); process.exit(2); }
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dir).filter((p) => /\.(js|mjs|css|html|json|map|txt)$/.test(p));
const key = process.env.GEMINI_API_KEY?.trim();
const forbidden = [["Gemini host", "generativelanguage.googleapis.com"], ["API key header", "x-goog-api-key"], ["key variable name", "GEMINI_API_KEY"], ["Google key pattern", "AIza"]];
const problems = [];
for (const f of files) {
  const t = readFileSync(f, "utf8");
  if (key && t.includes(key)) problems.push(`${f}: contains the API key value`);
  for (const [label, needle] of forbidden) if (t.includes(needle)) problems.push(`${f}: contains ${label} (${needle})`);
}
if (problems.length) { console.error("FAIL\n" + problems.join("\n")); process.exit(1); }
console.log(`OK: ${files.length} browser asset file(s) in ${dir} contain no API key value, Gemini host, key header or key variable name.${key ? " (a key value was set for this check)" : " (no key value was set; set GEMINI_API_KEY to a sentinel for the strongest check)"}`);
