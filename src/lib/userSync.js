/**
 * Pure helpers for syncing a visitor's lists and ratings. No React, no Firebase, so they are unit-tested.
 */
/** The lists that sync to the account. "reminders" = upcoming movies the visitor wants to be told about. */
export const LIST_KEYS = ["watchlist", "watched", "favs", "reminders"];

/** Just the syncable lists from any object that has them. */
export const pickLists = (source) =>
  Object.fromEntries(LIST_KEYS.map((key) => [key, Array.isArray(source?.[key]) ? [...source[key]] : []]));

/** A stable string for "did the lists change?" comparisons. */
export const listsKey = (source) => JSON.stringify(LIST_KEYS.map((key) => source?.[key] || []));

/** First sign-in on a device: keep everything from the account AND everything saved on this device. */
export function mergeLists(local, cloud) {
  return Object.fromEntries(
    LIST_KEYS.map((key) => [key, [...new Set([...(cloud?.[key] || []), ...(local?.[key] || [])])]]),
  );
}

/**
 * New aggregate { sum, count } after one user changes their rating from `before` to `after`
 * (0 = no rating). firestore.rules enforces exactly this arithmetic, so a user cannot fake the average.
 */
export function ratingDelta(aggregate, before, after) {
  const prev = aggregate || { sum: 0, count: 0 };
  return {
    sum: prev.sum + after - before,
    count: prev.count + (after > 0 ? 1 : 0) - (before > 0 ? 1 : 0),
  };
}

/**
 * Which lists win when a signed-in visitor's device meets their account copy?
 *   no account copy yet            -> this device
 *   first sign-in on this device   -> merge both (nothing is lost)
 *   returning, unsynced changes    -> this device (the changes are newer; they get pushed)
 *   returning, nothing pending     -> the account (so removals made on another device stick)
 */
export function chooseLists({ local, cloud, linked, dirty }) {
  if (!cloud) return pickLists(local);
  if (!linked) return mergeLists(local, cloud);
  return dirty ? pickLists(local) : pickLists(cloud);
}

/** Friendly text for a failed sync. "permission-denied" almost always means firestore.rules were not deployed yet. */
export const syncErrorMessage = (error) =>
  error?.code === "permission-denied"
    ? "Account sync isn't switched on yet. Your lists are saved on this device."
    : "Could not reach your account. Your changes are kept on this device.";

/** Average rating from an aggregate, or null when nobody has rated yet. */
export const averageRating = (aggregate) => (aggregate && aggregate.count > 0 ? aggregate.sum / aggregate.count : null);
