import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const src = walk(join(ROOT, "src")).filter(
  (p) => /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p),
);
const rel = (p: string) => relative(ROOT, p).replaceAll("\\", "/");

describe("API-key security", () => {
  it("only the server module reads the key or names the Gemini host", () => {
    const offenders = src
      .filter((p) =>
        /GEMINI_API_KEY|generativelanguage\.googleapis\.com|x-goog-api-key/.test(
          readFileSync(p, "utf8"),
        ),
      )
      .map(rel);
    expect(offenders).toEqual(["src/server/gemini.server.ts"]);
  });
  it("no client-exposed (VITE_*) Gemini variable anywhere", () => {
    const files = [...src, join(ROOT, "vite.config.ts"), join(ROOT, ".env.example")].filter(
      existsSync,
    );
    expect(
      files
        .filter((p) => /VITE_[A-Z_]*GEMINI|VITE_[A-Z_]*API_KEY/.test(readFileSync(p, "utf8")))
        .map(rel),
    ).toEqual([]);
  });
  it("browser code reaches Gemini only through server functions, never by importing the server module statically", () => {
    const importers = src
      .filter((p) => /from\s+["'][^"']*gemini\.server["']/.test(readFileSync(p, "utf8")))
      .map(rel);
    expect(importers).toEqual([]);
    const fn = readFileSync(join(ROOT, "src/lib/gemini.functions.ts"), "utf8");
    expect(fn).toMatch(/await import\("\.\.\/server\/gemini\.server"\)/);
    expect(fn).not.toMatch(/process\.env/);
  });
  it(".env files are git-ignored, and .env.example holds no real secret", () => {
    expect(readFileSync(join(ROOT, ".gitignore"), "utf8")).toMatch(/^\.env(\.\*)?$/m);
    const ex = readFileSync(join(ROOT, ".env.example"), "utf8");
    expect(ex).toMatch(/GEMINI_API_KEY=\s*$/m);
    expect(ex).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
  });
  it("no committed file contains something shaped like a Google API key", () => {
    const all = [
      ...walk(join(ROOT, "src")),
      ...walk(join(ROOT, "ml")).filter((p) => /\.(py|md|json|txt)$/.test(p)),
      join(ROOT, "README.md"),
    ].filter(existsSync);
    expect(
      all.filter((p) => /AIza[0-9A-Za-z_-]{30,}/.test(readFileSync(p, "utf8"))).map(rel),
    ).toEqual([]);
  });
});
