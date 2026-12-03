/**
 * The visitor's browser copy of the catalogue (localStorage). Shared by the Firebase service (which writes it) and
 * the app start-up (which reads it synchronously, so returning visitors see movies instantly while the app checks
 * in the background whether anything changed).
 */
const CACHE_KEY = "cv_catalogue_cache";

/** shards -> flat movie list, each movie tagged with its section. */
export const flattenShards = (shards) =>
  Object.values(shards).flatMap((shard) => (shard.movies || []).map((movie) => ({ ...movie, section: shard.section })));

/** { version, shards } or null. */
export function readCacheRaw() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    return cached && cached.shards ? cached : null;
  } catch {
    return null;
  }
}

export function writeCache(version, shards) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ version, shards }));
  } catch {
    /* storage full or blocked: the site still works without the cache */
  }
}

export const clearCache = () => {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
};

/** { version, movies } ready to show, or null when nothing is cached. */
export function readCatalogueCache() {
  const cached = readCacheRaw();
  return cached ? { version: cached.version || 0, movies: flattenShards(cached.shards) } : null;
}
