import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const FORBIDDEN_PATTERNS = [
  /\bwindow\b/,
  /\bdocument\b/,
  /\bnavigator\b/,
  /\bHTMLCanvasElement\b/,
  /\bCanvasRenderingContext2D\b/,
  /\bAudioContext\b/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bindexedDB\b/,
  /\bfetch\s*\(/,
];

describe("game-core purity", () => {
  it("contains zero DOM, Canvas, AudioContext, storage, or fetch references", () => {
    const coreDir = path.resolve(__dirname, "..");
    const files = fs
      .readdirSync(coreDir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

    expect(files.length).toBeGreaterThanOrEqual(5);

    for (const file of files) {
      const content = fs.readFileSync(path.join(coreDir, file), "utf8");
      // Strip comments so JSDoc explanations don't trigger false positives
      const codeOnly = content
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      for (const re of FORBIDDEN_PATTERNS) {
        expect(re.test(codeOnly), `${file} matched forbidden pattern ${re}`).toBe(false);
      }
    }
  });
});
