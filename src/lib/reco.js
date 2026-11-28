/** Recommendation helpers (pure). */

/** Movies similar to `movie`: hand-picked +10, shared genre +2 each, same language +2, category +1, director +3. */
export function similarTo(movie, movies, limit = 6) {
  const picked = new Set(movie.similar || []);
  return movies
    .filter((o) => o.id !== movie.id)
    .map((o) => ({
      o,
      score:
        (picked.has(o.id) ? 10 : 0) +
        o.genres.filter((g) => movie.genres.includes(g)).length * 2 +
        (o.lang === movie.lang ? 2 : 0) +
        (o.category === movie.category ? 1 : 0) +
        (o.director && o.director === movie.director ? 3 : 0),
    }))
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((e) => e.o);
}

/** "Picked for you": learn taste from watched + favourite movies (weighted by 1-5 rating), rank the rest. */
export function pickedForYou(movies, user, limit = 10) {
  const known = new Set([...user.watched, ...user.watchlist]);
  const taste = {};
  const bump = (key, amount) => (taste[key] = (taste[key] || 0) + amount);
  [...user.watched, ...user.favs].forEach((id) => {
    const m = movies.find((x) => x.id === id);
    if (!m) return;
    const w = (user.reviews[id]?.rating || 7) / 5;
    m.genres.forEach((g) => bump("g" + g, w));
    bump("l" + m.lang, w);
    bump("c" + m.category, w);
  });
  return movies
    .filter((m) => !known.has(m.id))
    .map((m) => ({
      m,
      score:
        m.genres.reduce((s, g) => s + (taste["g" + g] || 0), 0) +
        (taste["l" + m.lang] || 0) +
        (taste["c" + m.category] || 0) +
        (m.imdb || 0) / 10,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((e) => e.m);
}

/** Same movie all day, changes at midnight. */
export function movieOfTheDay(movies, today = new Date()) {
  if (!movies.length) return null;
  return movies[(today.getFullYear() * 372 + today.getMonth() * 31 + today.getDate()) % movies.length];
}

/**
 * "Since you liked X" rows. Seeds are movies the visitor rated 4-5 stars (best first), then their favourites.
 * Each row holds movies similar to the seed that they have not watched or queued, never repeated across rows.
 */
export function becauseYouLiked(movies, user, { rows = 2, per = 10 } = {}) {
  const known = new Set([...user.watched, ...user.watchlist]);
  const byId = new Map(movies.map((m) => [m.id, m]));
  const rated = Object.entries(user.reviews || {})
    .filter(([, r]) => r.rating >= 4)
    .sort((a, b) => b[1].rating - a[1].rating)
    .map(([id]) => id);
  const seeds = [...new Set([...rated, ...user.favs])].map((id) => byId.get(id)).filter(Boolean);
  const used = new Set();
  const out = [];
  for (const seed of seeds) {
    const list = similarTo(seed, movies, per * 3).filter((m) => !known.has(m.id) && !used.has(m.id)).slice(0, per);
    if (!list.length) continue;
    list.forEach((m) => used.add(m.id));
    out.push({ seed, movies: list });
    if (out.length >= rows) break;
  }
  return out;
}
