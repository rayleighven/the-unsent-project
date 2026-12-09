import { describe, expect, it } from "vitest";
import { detectSelfHarm, selfHarmFlag } from "@/lib/moderation/self-harm";

describe("self-harm indicators", () => {
  it("flags direct statements without needing an AI provider", () => {
    for (const text of [
      "Some nights I want to die and I don't know who to tell.",
      "I have been thinking about suicide again.",
      "I self-harmed last winter and never told anyone.",
      "Honestly I don't want to be here anymore.",
    ]) {
      expect(detectSelfHarm(text).flagged, text).toBe(true);
    }
  });

  it("does not flag ordinary grief or sadness", () => {
    for (const text of [
      "I miss her so much that my chest hurts.",
      "My father died in March and I still call his phone.",
      "I was so angry I couldn't speak for a week.",
    ]) {
      expect(detectSelfHarm(text).flagged, text).toBe(false);
    }
  });

  it("produces a high-severity, content-free flag", () => {
    const signal = detectSelfHarm("I want to die");
    const flag = selfHarmFlag(signal);
    expect(flag).toMatchObject({
      code: "self_harm",
      severity: "high",
      source: "self_harm",
    });
    expect(JSON.stringify(flag)).not.toContain("want to die");
  });

  it("returns no flag when nothing matched", () => {
    expect(selfHarmFlag(detectSelfHarm("I miss the bus"))).toBeNull();
  });
});
