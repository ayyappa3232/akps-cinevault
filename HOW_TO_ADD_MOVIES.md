# How to add movies (JSON files in `data/`)

```
data/
├── config.json                  OTT platform links, collections, the 22 languages
├── index.json                   list of movie files to load (generated, see step 5)
├── _template.json               a fully filled example entry (not loaded by the app)
└── movies/
    ├── past/                    released earlier
    │   ├── englishMovies.json
    │   └── teluguMovies.json
    ├── streaming/               on an Indian OTT right now (needs an `ott` entry)
    │   └── englishMovies.json
    └── upcoming/                not released yet
        ├── englishMovies.json
        └── teluguMovies.json
```

The **folder** decides the section (past / streaming / upcoming). The **file name** is `<language>Movies.json`
(`hindiMovies.json`, `koreanMovies.json`, …). Each file is a JSON array `[ {...}, {...} ]`.

> The app reads these files with `fetch`, so open it with `npm start` (http://localhost:8000).
> Opening `index.html` straight from disk shows an instruction screen instead.

## Add a movie in 5 steps

1. **Pick the file.** Released earlier → `past/`. On an Indian OTT now → `streaming/`. Not out yet → `upcoming/`.
   Need a new language or section? `npm run new:file -- upcoming hindi` creates it and updates the index.
2. **Copy** the object from `data/_template.json` into that file's array (add a comma between movies).
3. **Fill the required fields:** `id` (unique, `title-year`), `title`, `year`, `lang`, `category`, `genres`, `synopsis`.
   Everything else is optional. Delete lines you don't need.
4. **Poster (optional):** save `assets/posters/<id>.jpg` (2:3, about 400×600). No file → a generated cover is shown.
5. **Check:** `npm run check` validates every file and tells you the file and movie of each problem.
   If you created a file by hand, run `npm run build:index` first. The app also shows a banner for problems.

## Moving a movie between sections

Cut its object from one file and paste it into the file in the other folder (same language file name).
Upcoming → streaming: also change `status` to `released` (or delete it) and add an `ott` entry.

## Fields

| Field                                                                    | Required             | Notes                                                                                                                                                                                |
| ------------------------------------------------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`, `title`, `year`, `lang`, `category`, `genres`, `synopsis`          | yes                  | `lang` must be a name in `config.json → languages`. `category`: Indian, Hollywood, Korean, International, Japanese, Documentaries, Animation.                                        |
| `ott`                                                                    | only in `streaming/` | `[{ "p": "Netflix", "s": "unverified" }]`. `p` must match `config.json → platforms`. `s`: verified, unverified, unavailable. Optional `web` / `app` links.                           |
| `status`                                                                 | upcoming only        | `scheduled`, `post-production`, `in-production`, `announced`. Default: `announced` in upcoming, `released` elsewhere.                                                                |
| `releaseDate`                                                            | optional             | `2027-03-25`. Shown on upcoming movies and used for sorting.                                                                                                                         |
| `era`                                                                    | optional             | Automatic from `year`: classic ≤ 1989, modern-classic 1990–2019, recent 2020–(this year − 2), current = last 2 years, upcoming = `upcoming/` folder. Set `era` yourself to override. |
| `parentGuide`                                                            | optional             | `{ "children": "safe" \| "with-parental-guidance" \| "not-recommended", "age": "13+", "reason": "…", "concerns": ["Violence"] }`                                                     |
| `learning`                                                               | optional             | What viewers can take away: `["Resilience", "Friendship"]`                                                                                                                           |
| `watchFor`                                                               | optional             | What to notice: `["Screenplay", "Music"]`                                                                                                                                            |
| `historicalImportance`                                                   | optional             | Why the film matters (awards, influence).                                                                                                                                            |
| `why`                                                                    | optional             | One-line "why watch".                                                                                                                                                                |
| `imdb`, `duration`, `country`, `director`, `cast`, `original`, `trailer` | optional             | `trailer` = YouTube id.                                                                                                                                                              |
| `must`, `gem`, `trending`, `featured`                                    | optional             | `true` puts it in Must Watch / Hidden Gems / Trending / the home carousel.                                                                                                           |
| `collections`, `similar`                                                 | optional             | Collection names (see `config.json`) and ids of related movies.                                                                                                                      |
| `poster`, `backdrop`                                                     | optional             | Default poster path is `assets/posters/<id>.jpg`. `backdrop` is used by the carousel.                                                                                                |

## Rules `npm run check` enforces

- `id` unique across **all** files; only letters, numbers, `-` and `_`.
- `streaming/` movies need an `ott` entry; every `ott.p` must exist in `config.json`.
- `upcoming/` movies cannot have status `released`; `past/` and `streaming/` movies must be released.
- `language`, `category`, `era`, `parentGuide.children`, `releaseDate` format are validated.
- Warnings (don't fail): missing parent guide, missing poster file, language not matching the file name.

## Editing inside the app

**Manage Movies** edits are saved in your browser only. When you are done choose **Export data pack (.zip)**:
delete `data/movies/`, unzip the pack over the project (it contains `data/movies/…` and `data/index.json`),
run `npm run check`, then deploy. If you edit the JSON files directly, the app drops the browser edits
automatically and shows your files.

## Deploy checklist

1. `npm run check` passes.
2. Bump `CACHE_VERSION` in `service-worker.js` (e.g. `cinevault-v6`).
3. Commit and push (GitHub Pages).

## Data honesty

Ratings and OTT availability change. Keep `"s": "unverified"` until you have checked a title for India, and
only add upcoming titles and dates you can source (studio announcement, official page).
