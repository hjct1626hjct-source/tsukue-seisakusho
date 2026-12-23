import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/studio/route";
import {
  buildArtStyleOptions,
  detectCustomGenreHint,
  injectIntentionalBugIntoHtml,
  shouldRecommendCustomMode,
  stripMarkdownCodeFence,
  validateCustomGameHtml,
} from "../custom-game-guard";
import {
  buildLocalCustomGameHtml,
  buildLocalCustomProposals,
  extractCustomMeta,
  repairLocalCustomGameHtml,
} from "../custom-local-generator";
import { CUSTOM_GAME_MAX_HTML_BYTES } from "../ai-config";

const mockCreate = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    this.interactions = { create: mockCreate };
  }),
}));

describe("custom mode routing, art styles, static guard, and local templates", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
    mockCreate.mockReset();
  });

  it("routes non-platformer/shooter prompts to custom mode automatically", () => {
    expect(detectCustomGenreHint("雨音の和風リズムゲーム")).toBe("rhythm");
    expect(detectCustomGenreHint("お茶会落ち物パズル")).toBe("puzzle");
    expect(detectCustomGenreHint("迷い森のミニRPG")).toBe("rpg");

    expect(shouldRecommendCustomMode("雨音の和風リズムゲーム")).toBe(true);
    expect(shouldRecommendCustomMode("お茶会落ち物パズル")).toBe(true);
    expect(shouldRecommendCustomMode("迷い森のミニRPG")).toBe(true);
    expect(shouldRecommendCustomMode("湯けむり温泉街の屋根を駆ける黒猫アクション")).toBe(false);
    expect(shouldRecommendCustomMode("夜空の見下ろしシューティング")).toBe(false);
  });

  it("builds 2 distinct art-style options with valid 6-digit hex colors", () => {
    const [a, b] = buildArtStyleOptions("雨音の和風リズムゲーム");
    expect(a.id).not.toBe(b.id);
    expect(a.name).not.toBe(b.name);
    expect(a.palette.bg).not.toBe(b.palette.bg);
    const hexRe = /^#[0-9A-Fa-f]{6}$/;
    for (const style of [a, b]) {
      for (const hex of Object.values(style.palette)) {
        expect(hex).toMatch(hexRe);
      }
    }
  });

  it("generates 3 distinct custom concept proposals and all 3 templates pass static guard", () => {
    const proposals = buildLocalCustomProposals("雨音の和風リズムゲーム");
    expect(proposals).toHaveLength(3);
    const hints = new Set(proposals.map((p) => p.genreHint));
    expect(hints.size).toBe(3);

    const [style] = buildArtStyleOptions("雨音の和風リズムゲーム");
    for (const prop of proposals) {
      const html = buildLocalCustomGameHtml(prop, style);
      const check = validateCustomGameHtml(html);
      expect(check.ok, `${prop.genreHint} issues: ${check.issues.join(", ")}`).toBe(true);
      expect(check.issues).toHaveLength(0);
    }
  });

  it("rejects unsafe HTML patterns and strips markdown code fences", () => {
    const fenced = "```html\n<!doctype html><html><head><title>テストゲーム</title></head><body><canvas id='c' width='640' height='360'></canvas><script>const x = 1; console.log(x);</script></body></html>\n```";
    expect(stripMarkdownCodeFence(fenced)).toContain("<!doctype html>");
    expect(validateCustomGameHtml(fenced).ok).toBe(true);

    const forbiddenSamples = [
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>fetch("x");</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>localStorage.setItem("a","b");</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>console.log(document.cookie);</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>window.top.location = "/";</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>eval("1+1");</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>new Function("return 1");</script></body></html>`,
      `<!doctype html><html><head><title>bad</title><script src="https://cdn.example.com/lib.js"></script></head><body><canvas id="c" width="320" height="240"></canvas></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><canvas id="c" width="320" height="240"></canvas><script>const u = "https://example.com/a.png";</script></body></html>`,
      `<!doctype html><html><head><title>bad</title></head><body><div>no canvas element present here at all</div><script>const x = 1;</script></body></html>`,
    ];

    for (const bad of forbiddenSamples) {
      const res = validateCustomGameHtml(bad);
      expect(res.ok, `should reject: ${bad}`).toBe(false);
      expect(res.issues.length).toBeGreaterThan(0);
    }

    const oversized = `<html><body><canvas></canvas><script>${"a".repeat(CUSTOM_GAME_MAX_HTML_BYTES + 100)}</script></body></html>`;
    expect(validateCustomGameHtml(oversized).ok).toBe(false);
  });

  it("repairs intentional bug hook and applies Japanese chat modifications & style swap", () => {
    const [proposal] = buildLocalCustomProposals("雨音の和風リズムゲーム");
    const [styleA, styleB] = buildArtStyleOptions("雨音の和風リズムゲーム");
    const baseHtml = buildLocalCustomGameHtml(proposal!, styleA);
    const brokenHtml = injectIntentionalBugIntoHtml(baseHtml);
    expect(brokenHtml).toContain("data-tsukue-demo-bug");

    const repaired = repairLocalCustomGameHtml({
      html: brokenHtml,
      instruction: "スピードを速くして、もっと難しくして、タイトルを「雨音の太鼓」にして",
      styleOverride: styleB,
    });
    expect(repaired.html).not.toContain("data-tsukue-demo-bug");
    expect(validateCustomGameHtml(repaired.html).ok).toBe(true);

    const meta = extractCustomMeta(repaired.html);
    expect(meta).not.toBeNull();
    expect(meta!.title).toBe("雨音の太鼓");
    expect(meta!.difficulty).toBe("hard");
    expect(meta!.style.id).toBe(styleB.id);
    expect(meta!.speedMul).toBeGreaterThan(1);
  });

  it("handles /api/studio custom actions: unset key fallback, valid mocked HTML, and static-guard rejection", async () => {
    // 1) Unset key fallback
    delete process.env.GEMINI_API_KEY;
    const [proposal] = buildLocalCustomProposals("お茶会落ち物パズル");
    const [style] = buildArtStyleOptions("お茶会落ち物パズル");

    const unsetReq = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "generateCustomGame",
        themePrompt: "お茶会落ち物パズル",
        proposal,
        artStyle: style,
      }),
    });
    const unsetRes = await POST(unsetReq);
    expect(unsetRes.status).toBe(200);
    const unsetJson = await unsetRes.json();
    expect(unsetJson.ok).toBe(false);
    expect(unsetJson.fallback).toBe(true);

    // 2) Valid mocked Gemini custom HTML
    process.env.GEMINI_API_KEY = "test-placeholder-key-not-real";
    const safeHtml = "<!doctype html><html><body><canvas id='c' width='640' height='360'></canvas><script>const c=document.getElementById('c');const x=c.getContext('2d');x.fillStyle='#FAF7F0';x.fillRect(0,0,640,360);</script></body></html>";
    mockCreate.mockResolvedValueOnce({
      output_text: JSON.stringify({
        title: "抹茶ドロップ",
        summary: "単体HTMLを生成しました",
        html: safeHtml,
        teamLines: [{ memberId: "programmer", text: "組み上げたよ。" }],
      }),
      usage: { total_tokens: 420 },
    });

    const okReq = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "generateCustomGame",
        themePrompt: "お茶会落ち物パズル",
        proposal,
        artStyle: style,
      }),
    });
    const okRes = await POST(okReq);
    const okJson = await okRes.json();
    expect(okJson.ok).toBe(true);
    expect(okJson.data.title).toBe("抹茶ドロップ");
    expect(okJson.data.html).toContain("<canvas");

    // 3) Unsafe mocked Gemini HTML rejected by server-side static guard
    mockCreate.mockResolvedValueOnce({
      output_text: JSON.stringify({
        title: "危険なゲーム",
        summary: "fetchを含む",
        html: "<!doctype html><html><body><canvas></canvas><script>fetch('/steal');localStorage.setItem('a','1');</script></body></html>",
        teamLines: [],
      }),
      usage: { total_tokens: 120 },
    });

    const badReq = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "repairCustomGame",
        currentHtml: safeHtml,
        instruction: "スコアを増やして",
        artStyle: style,
      }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(200);
    const badJson = await badRes.json();
    expect(badJson.ok).toBe(false);
    expect(badJson.fallback).toBe(true);
    expect(badJson.reason).toContain("静的検査NG");
    expect(Array.isArray(badJson.issues)).toBe(true);
  });

  it("tailors RPG world, hero, enemies, and distinct art-style shapes to prompt like RPGワンピースのゲーム", async () => {
    const proposals = buildLocalCustomProposals("RPGワンピースのゲーム");
    const rpgProp = proposals.find((p) => p.genreHint === "rpg")!;
    expect(rpgProp.heroName).toBe("ルカ");
    expect(rpgProp.title).not.toContain("ハル");
    expect(rpgProp.ruleSummary).toContain("海兵隊");

    const [styleA, styleB] = buildArtStyleOptions("RPGワンピースのゲーム");
    expect(styleA.characterShape).not.toBe(styleB.characterShape);
    expect(styleA.strokeStyle).not.toBe(styleB.strokeStyle);

    const html = buildLocalCustomGameHtml(rpgProp, styleA, undefined, "RPGワンピースのゲーム");
    expect(html).toContain("ルカ");
    expect(html).toContain("海兵隊");
    expect(html).toContain("鉄腕の海賊団長");
    expect(html).toContain("黄金の羅針盤");
    expect(html).toContain("第1章：前哨の道");
    expect(html).toContain("第3章：最奥・決戦殿");
    expect(html).toContain("★必殺");
    expect(html).not.toContain("ハル");
    expect(html).not.toContain("敗北！！1");
    expect(validateCustomGameHtml(html).ok).toBe(true);

    const puzProp = proposals.find((p) => p.genreHint === "puzzle")!;
    const puzHtml = buildLocalCustomGameHtml(puzProp, styleB, undefined, "お茶会パズル");
    expect(puzHtml).toContain("tb-hold");
    expect(puzHtml).toContain("爆弾炸裂");
    expect(validateCustomGameHtml(puzHtml).ok).toBe(true);

    const rhyProp = proposals.find((p) => p.genreHint === "rhythm")!;
    const rhyHtml = buildLocalCustomGameHtml(rhyProp, styleA, undefined, "雨音の和風リズム");
    expect(rhyHtml).toContain("熱狂×2");
    expect(rhyHtml).toContain("大サビ");
    expect(validateCustomGameHtml(rhyHtml).ok).toBe(true);

    // planCustomArchitecture unset key fallback
    delete process.env.GEMINI_API_KEY;
    const planReq = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "planCustomArchitecture",
        themePrompt: "RPGワンピースのゲーム",
        proposal: rpgProp,
        artStyle: styleA,
      }),
    });
    const planRes = await POST(planReq);
    expect(planRes.status).toBe(200);
    const planJson = await planRes.json();
    expect(planJson.ok).toBe(false);
    expect(planJson.fallback).toBe(true);
  });
});
