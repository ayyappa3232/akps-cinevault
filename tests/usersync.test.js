import { describe, expect, it } from "vitest";
import { averageRating, listsKey, mergeLists, pickLists, ratingDelta } from "../src/lib/userSync";

describe("lists", () => {
  it("merges local and cloud without duplicates, cloud first", () => {
    const merged = mergeLists({ watchlist: ["b", "c"], watched: [], favs: ["x"] }, { watchlist: ["a", "b"], watched: ["w"], favs: [] });
    expect(merged).toEqual({ watchlist: ["a", "b", "c"], watched: ["w"], favs: ["x"] });
  });
  it("pickLists / listsKey are defensive", () => {
    expect(pickLists({ watchlist: ["a"] })).toEqual({ watchlist: ["a"], watched: [], favs: [] });
    expect(listsKey({ watchlist: ["a"] })).not.toBe(listsKey({ watchlist: ["b"] }));
  });
});

describe("community rating arithmetic (mirrors firestore.rules)", () => {
  it("first rating adds to sum and count", () => expect(ratingDelta(null, 0, 4)).toEqual({ sum: 4, count: 1 }));
  it("changing a rating adjusts the sum only", () => expect(ratingDelta({ sum: 9, count: 2 }, 4, 5)).toEqual({ sum: 10, count: 2 }));
  it("removing a rating subtracts it", () => expect(ratingDelta({ sum: 9, count: 2 }, 4, 0)).toEqual({ sum: 5, count: 1 }));
  it("average", () => {
    expect(averageRating({ sum: 9, count: 2 })).toBe(4.5);
    expect(averageRating(null)).toBeNull();
    expect(averageRating({ sum: 0, count: 0 })).toBeNull();
  });
});
