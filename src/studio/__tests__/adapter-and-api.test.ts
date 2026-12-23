import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/studio/route";
import { LocalEngineAdapter } from "../local-engine";
import { buildZenmaiMasterSpec } from "@/presets/platformer-zenmai";

const mockCreate = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    this.interactions = { create: mockCreate };
  }),
}));

describe("hybrid StudioAdapter & /api/studio route", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
    mockCreate.mockReset();
  });

  it("returns fallback:true without error when GEMINI_API_KEY is unset", async () => {
    delete process.env.GEMINI_API_KEY;
    const getRes = await GET();
    const getJson = await getRes.json();
    expect(getJson.configured).toBe(false);

    const req = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "proposeConcepts", themePrompt: "温泉街の黒猫" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.fallback).toBe(true);
  });

  it("returns parsed structured proposals when mocked Gemini responds validly", async () => {
    process.env.GEMINI_API_KEY = "test-placeholder-key-not-real";
    mockCreate.mockResolvedValueOnce({
      output_text: JSON.stringify({
        proposals: [
          { id: "p1", title: "湯けむりジャンプ", subtitle: "屋根アクション", genre: "platformer", coreLoop: "走る", heroName: "クロ", heroQuote: "ニャ", visualMood: "暖簾", plannerNote: "王道" },
          { id: "p2", title: "温泉防衛STG", subtitle: "見下ろしSTG", genre: "shooter", coreLoop: "避ける", heroName: "タマ", heroQuote: "いくぞ", visualMood: "夜湯", plannerNote: "別案" },
          { id: "p3", title: "桶ラン", subtitle: "速攻ラン", genre: "platformer", coreLoop: "跳ぶ", heroName: "クロ", heroQuote: "急げ", visualMood: "檜", plannerNote: "高速" },
        ],
        teamLines: [{ memberId: "planner", text: "3案まとめたよ。" }],
      }),
      usage: { total_tokens: 180 },
    });

    const req = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "proposeConcepts", themePrompt: "温泉街の黒猫" }),
    });
    const res = await POST(req);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.proposals).toHaveLength(3);
    expect(json.tokensUsed).toBe(180);
  });

  it("falls back safely and redacts key-like substrings on malformed response or error", async () => {
    process.env.GEMINI_API_KEY = "AQ.FakeTestTokenValue1234567890abcdef";
    mockCreate.mockRejectedValueOnce(
      new Error("Upstream denied AQ.FakeTestTokenValue1234567890abcdef")
    );

    const req = new Request("http://localhost/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "proposeConcepts", themePrompt: "森のキツネ" }),
    });
    const res = await POST(req);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.fallback).toBe(true);
    expect(json.reason).not.toContain("AQ.FakeTestTokenValue");
    expect(json.reason).toContain("[REDACTED]");
  });

  it("LocalEngineAdapter parses Japanese chat instructions accurately", async () => {
    const engine = new LocalEngineAdapter();
    const spec = buildZenmaiMasterSpec();
    const beforeJump = spec.platformer!.playerParams.jumpVelocity;
    const res = await engine.applyChatInstruction(spec, "ジャンプを少し高くして、明るくして", null);
    expect(res.spec.platformer!.playerParams.jumpVelocity).toBeGreaterThan(beforeJump);
    expect(res.changedFields.length).toBeGreaterThanOrEqual(2);
  });
});
