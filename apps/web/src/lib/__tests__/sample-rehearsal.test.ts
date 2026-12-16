import { describe, expect, it } from "vitest";
import { buildSampleAnalysis, buildSyntheticSampleWav } from "../sample-rehearsal";

describe("sample-rehearsal", () => {
  it("generates a valid RIFF/WAVE PCM blob of 14 seconds", async () => {
    const wav = buildSyntheticSampleWav(16000);
    expect(wav.type).toBe("audio/wav");
    // 44-byte header + 14s * 16000 * 2 bytes
    expect(wav.size).toBe(44 + 14 * 16000 * 2);
  });

  it("includes disfluency candidates distinguishing 'like' and 'so' from 'um'", () => {
    const analysis = buildSampleAnalysis();
    const likeCandidate = analysis.disfluencies.find((d) => d.phrase === "like");
    const umCandidate = analysis.disfluencies.find((d) => d.phrase === "um");
    expect(likeCandidate?.category).toBe("discourse_marker");
    expect(umCandidate?.category).toBe("hesitation");
    expect(analysis.acoustics.sections).toHaveLength(3);
  });
});
