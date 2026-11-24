import { describe, expect, it } from "vitest";
import { ottBadges } from "../src/lib/ott";
import { syncErrorMessage } from "../src/lib/userSync";

describe("ottBadges", () => {
  it("shows nothing when there is no OTT data", () => expect(ottBadges({ ott: [] }).all).toEqual([]));
  it("uses brand letters and marks confirmed vs not confirmed", () => {
    const { shown } = ottBadges({ ott: [{ p: "Netflix", s: "unverified" }, { p: "ZEE5", s: "verified" }, { p: "Amazon Prime Video" }] });
    expect(shown.map((b) => [b.short, b.verified])).toEqual([["Z", true], ["N", false], ["A", false]]); // confirmed first
  });
  it("hides unavailable platforms and duplicates", () => {
    const { all } = ottBadges({ ott: [{ p: "Netflix", s: "unavailable" }, { p: "ZEE5", s: "verified" }, { p: "ZEE5", s: "verified" }] });
    expect(all.map((b) => b.name)).toEqual(["ZEE5"]);
  });
  it("caps visible badges and counts the rest", () => {
    const r = ottBadges({ ott: ["Netflix", "ZEE5", "Aha", "Hoichoi", "ManoramaMAX"].map((p) => ({ p, s: "verified" })) });
    expect(r.shown).toHaveLength(3);
    expect(r.extra).toBe(2);
  });
  it("falls back to the first letter for an unknown platform", () => expect(ottBadges({ ott: [{ p: "Mubi" }] }).shown[0].short).toBe("M"));
});

describe("syncErrorMessage", () => {
  it("points permission errors at account sync not being switched on", () => expect(syncErrorMessage({ code: "permission-denied" })).toMatch(/isn't switched on/));
  it("uses the generic message otherwise", () => expect(syncErrorMessage(new Error("x"))).toMatch(/Could not reach/));
});
