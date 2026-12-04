import { describe, expect, it } from "vitest";
import { decayVelocity, MAX_VELOCITY, releaseVelocity } from "./momentum";

describe("releaseVelocity", () => {
  it("measures speed over the end of the drag", () => {
    const samples = [
      { t: 0, x: 0 },
      { t: 200, x: 10 },
      { t: 250, x: 60 },
      { t: 300, x: 110 },
    ];
    // Only the last 100 ms (200 → 300) counts: 100 px in 100 ms
    expect(releaseVelocity(samples, 305)).toBeCloseTo(1);
  });

  it("is negative when flung left", () => {
    expect(releaseVelocity([{ t: 0, x: 100 }, { t: 50, x: 0 }], 50)).toBeCloseTo(-2);
  });

  it("is zero when the pointer was held still before release", () => {
    expect(releaseVelocity([{ t: 0, x: 0 }, { t: 50, x: 100 }], 400)).toBe(0);
  });

  it("is zero with too few samples", () => {
    expect(releaseVelocity([], 0)).toBe(0);
    expect(releaseVelocity([{ t: 0, x: 0 }], 0)).toBe(0);
  });

  it("caps very fast flicks", () => {
    expect(releaseVelocity([{ t: 0, x: 0 }, { t: 10, x: 1000 }], 10)).toBe(MAX_VELOCITY);
  });
});

describe("decayVelocity", () => {
  it("slows down over time and keeps direction", () => {
    const v = decayVelocity(2, 100);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(2);
    expect(decayVelocity(-2, 100)).toBeCloseTo(-v);
  });

  it("is independent of frame rate", () => {
    const oneStep = decayVelocity(3, 32);
    const twoSteps = decayVelocity(decayVelocity(3, 16), 16);
    expect(twoSteps).toBeCloseTo(oneStep);
  });
});
