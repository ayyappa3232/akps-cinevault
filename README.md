# CineVault (React + Redux Toolkit + Firebase)

A curated movie site. **Visitors** browse for free and can optionally create an account to sync their lists across devices
and to rate movies. **Only you** can add, edit or delete movies, from a private admin login. Runs entirely on Firebase's free
**Spark** plan, with images on Cloudinary's free plan.

```
Visitor's browser ──read──▶ Firestore (public read)        Firebase Hosting serves the React app
Your browser ──login──▶ Firebase Auth ──write──▶ Firestore (rules allow ONLY your UID)
Visitor (signed in) ──▶ users/<uid> (own lists + ratings) and ratings/<movie> (community average)
Your browser ──upload──▶ Cloudinary (poster/backdrop images; Firestore stores just the URL)
```

## What needs an account?
| Feature | Without account | With account |
| --- | --- | --- |
| Browse, search, filters, trailers, where-to-watch | ✅ | ✅ |
| Compare, Share | ✅ | ✅ |
| Watchlist, Watched, Favourites | ✅ saved **on this device** (the site tells them once per session) | ✅ synced to the account, so they follow you across devices |
| Rate and review movies | 🔒 sign-in prompt | ✅ saved to the account; needs a **verified email** (Google accounts are verified automatically) |
| Publish a public review (shown with a display name, never the email) | 🔒 | ✅ optional, per review |
| Read other viewers' reviews | ✅ | ✅ |
| Reminders for upcoming releases (🔔), calendar file (📅) | ✅ saved on this device | ✅ synced across devices |
| Community rating ("Viewers ★ 4.2 · 12") shown on every movie | ✅ visible | ✅ visible |
| Recently viewed | this device only | this device only (never synced) |

**Sign-in behaviour:** the first time you sign in on a device, lists saved on that device are merged into your account.
After that the account is the source of truth. Signing out clears the lists from that device so the next person does not see them.
Ratings are private notes + a public average; the average is computed from per-user ratings by a rule-protected transaction.

## Streaming badges on posters
Each poster shows small letters for where it streams in India: **N** Netflix, **A** Amazon Prime Video, **J** JioHotstar,
**Z** ZEE5, **S** Sony LIV, **ah** Aha, **SN** Sun NXT, **tv** Apple TV+, **LG** Lionsgate Play, **H** Hoichoi, **M** ManoramaMAX
(letters and colours live in `PLATFORMS` in `src/config/constants.js`).

| Badge | Meaning |
| --- | --- |
| Solid colour | OTT entry has `"s": "verified"` (you checked it) |
| Dashed outline | `"s": "unverified"` (probably there, not confirmed) |
| nothing | no OTT data (or `"s": "unavailable"`); the site never guesses |

Confirmed platforms are listed first; at most three show, then `+n`. Hover for the full list.

## Public reviews, email verification and App Check
**Public reviews.** A signed-in visitor with a verified email picks a rating (always counted in the average) and may write a
review (max 600 characters) and tick *Publish my review publicly*. Published reviews show the **display name** the visitor typed
(2-24 characters), never their email. Anyone can tap **Read viewer reviews** (10 at a time). Unpublished notes stay private.
Each review is its own document at `ratings/<movie>/reviews/<uid>`; the rules require the review's rating to equal the rating saved
in the same transaction and the email to be verified.
**Moderation:** signed in as the admin, each review shows **Remove** (rules allow the admin UID to delete any review; the rating
still counts). Changing a review's wording is not possible, only removal.

**Email verification.** Registering sends Firebase's verification email. Until the visitor clicks the link, the movie dialog shows
"Verify your email to rate" with **Resend email** and **I've verified my email** (this refreshes the sign-in token). Google sign-in
is verified automatically. Customise the email under Authentication → Templates; the first one often lands in spam.
Lists, favourites and reminders do not need verification.

**App Check (optional, recommended before launch).** It blocks scripts that call your Firebase project without going through your site.
1. https://www.google.com/recaptcha/admin → create a **reCAPTCHA v3** site; add `<project>.web.app` and `localhost`. Copy the **site key** and **secret key**.
2. Firebase console → **App Check → Apps →** your web app → **reCAPTCHA** → paste the **secret key** → Save.
3. Put the site key in `.env` as `VITE_APPCHECK_SITE_KEY`, rebuild and redeploy.
4. For `npm run dev`, open the console: it prints a **debug token**. Add it under App Check → ⋮ → **Manage debug tokens**.
5. App Check → **APIs → Cloud Firestore** (and Authentication): watch the metrics. When ~100% of requests are "verified", click **Enforce**.
   *Do not enforce first*: older cached pages and anything without the key would be rejected.

## Fill from TMDB (admin)
On **Add movie**, open *✨ Fill from TMDB*, paste your free TMDB key (themoviedb.org → Settings → API), search a title and click a result.
The form fills: title, year, original title, language, category, genres, runtime, country, director, top cast, synopsis, poster and
backdrop, official YouTube trailer, and **Indian streaming platforms** (marked *unverified* with today's check date).
Section is guessed: future release date → Upcoming (scheduled, with the date); on a platform → Streaming now; otherwise Past.
- The key is stored **only in your browser** (never in the built site or git). TMDB's rating is *not* IMDb's, so IMDb stays blank.
- *Overwrite* is on for new movies and off when editing (then only blank fields are filled).
- Poster/backdrop URLs point at TMDB's image server; tap **Copy to Cloudinary** on an image to keep your own permanent copy.
- Parent guide, "why watch", learning points etc. are editorial, so they are left for you.
- Please review everything before saving. This product uses the TMDB API but is not endorsed or certified by TMDB.

## Reminders for upcoming releases
On an upcoming movie, **🔔 Remind me** adds it to the visitor's reminders (synced when signed in) and, if it has a release date,
**📅 Add to calendar** downloads an `.ics` file (all-day event + an alarm one day before; works with Google/Apple/Outlook calendars).
The Home page shows a **Your reminders** banner for reminders that matter now: release within 14 days, releasing today, or the movie
has since moved to *Streaming now* / *Past* ("Now streaming on Netflix"). The **Reminders** page lists all of them.
**Limit:** without a server the app cannot push a notification while it is closed. True push/email reminders need a backend
(Cloud Functions needs the paid Blaze plan, or a free third-party scheduler). Keep release dates up to date so reminders stay accurate.

## Admin dashboard
Open the admin panel to see: **KPI cards** (movies with a section bar, languages, *needs attention*, storage), **Movies by language**,
a **section donut** and category bars, **Recently added** (click to edit), and a **Needs attention** area with data-health problems
and the **OTT listings to re-check**. In that list, tick the entries you have confirmed are still correct (or *Select all*) and press
**Mark N as checked today** to stamp today's date in one save. Only do this for listings you actually verified.
The **Storage** section shows how full each Firestore document is (1 MiB limit).

## Loading speed
- Before any JavaScript arrives, the page shows a branded splash (it is part of `index.html`).
- While movies load, every page shows a **skeleton** shaped like the real page (hero, genre chips, poster rows, or a grid) and a thin gold progress bar.
- **Returning visitors see movies instantly**: the browser keeps the last catalogue (`localStorage`), the app shows it immediately and checks
  the version number in the background, then swaps in new data only if something changed. If the network is down, the cached movies stay.
- The admin panel never edits from the cache: it waits for the live copy first (so you cannot overwrite newer data).
- Firebase code starts downloading in parallel with the first render, and the browser pre-connects to Firestore and Cloudinary.

## "Last checked" dates on streaming info
Each OTT entry can carry `"checked": "2026-11-24"`. The admin form has a date field and a **Today** button per platform (choosing
*verified* stamps today automatically). On posters and in the movie dialog:
- checked within 90 days → normal; **older than 90 days → dimmed** with "may be out of date" (the limit is `OTT_STALE_DAYS`);
- the admin **Dashboard** lists *OTT listings to re-check* (older than 90 days, or marked verified with no date), oldest first.

## "Since you liked…" rows
Home shows up to two rows built from the movies a visitor rated 4-5 stars (best first), then their favourites: similar movies they have
not watched or queued. Signed-out visitors get rows from their favourites.

## How "only I can edit the catalogue" works
- **Real protection = Firestore security rules** (`firestore.rules`): catalogue writes are accepted only when
  `request.auth.uid` equals *your* UID. Visitors can create accounts, but those accounts can only touch their own
  `users/<uid>` document and the rating counters, never the catalogue.
- **The admin URL** (`/<VITE_ADMIN_PATH>`) shows *only a login page* to anyone not signed in as the admin UID. It is not linked
  from the public site and is marked `noindex`. A visitor account that opens it is told it is not the admin account.
  Treat the secret path as a bonus, not the lock: the admin screens ship in the public JavaScript (they contain no secrets).
- Use a long, unique password for the admin account.
- **Finding the admin panel:** sign in on the public site with your admin account (the Sign in button), open the round avatar
  menu and choose **Admin panel →**. That link is only rendered when the signed-in UID equals `VITE_ADMIN_UID`, so
  nobody else ever sees it. You can also type the URL directly: `/<VITE_ADMIN_PATH>`.

## Free-plan (Spark) budget
| Service | Free allowance | How this app stays inside it |
| --- | --- | --- |
| Firestore | 1 GiB, 50k reads/day, 20k writes/day | Movies are stored in a few documents (one per section + language, e.g. `past__telugu`). A visitor reads ~10-20 docs **once**, then caches the catalogue and only re-checks a 1-document version number (1 read). A signed-in visitor adds 1 read per session (their lists) and 1 read per movie opened (its rating document, cached for the session). Public reviews cost 1 read per review shown: 10 at a time, only when the visitor taps “Read viewer reviews”. List changes are written 1.5 s after the last tap, so rapid taps are one write. |
| Hosting | 10 GB storage, 360 MB/day transfer | The built site is under 1 MB; images are not on Firebase. |
| Auth | Email/password and Google sign-in are free | You plus your visitors. |
| Cloudinary | Free plan with monthly credits | Images are resized/compressed on delivery (`f_auto,q_auto,w_400`). |

Firestore documents max out at 1 MiB, roughly 700-900 movies per language+section. The admin **Dashboard** shows
each document's size. Firebase Storage is not used: new projects need a paid plan for it.
**Spark has no automatic backups**, so use *Import / Export → Export* after each editing session.

---

## 1. Try it locally without Firebase (2 minutes)
```bash
npm install
cp .env.example .env        # then set VITE_DEMO=true in .env
npm run dev                 # http://localhost:5173
```
Demo mode keeps data in your browser. Go to `/admin`, sign in with any email and a 6+ character password, then
**Import / Export → Download sample**, choose that file, and import it. Turn demo off (`VITE_DEMO=false`) for real use.

## 2. Create the Firebase project (free Spark plan, no card)
1. https://console.firebase.google.com → **Add project** (Analytics optional). Do **not** upgrade the plan.
2. **Build → Firestore Database → Create database** → location **asia-south1 (Mumbai)** (cannot be changed later)
   → **Start in production mode**.
3. **Build → Authentication → Get started → Sign-in method**: enable **Email/Password** (leave "Email link" off) and, optionally, **Google** (choose a support email). Google sign-in lets visitors join with one tap.
4. **Authentication → Users → Add user**: your email and a long, unique password.
   Copy the new user's **User UID**.
5. **Authentication → Settings → User actions**: keep **Enable create (sign-up)** **ON**, because visitors register their own accounts. (Your admin rights come from your UID in the rules, not from sign-ups being closed.)
6. **Project settings (gear) → General → Your apps → Web `</>`** → register an app (skip "Firebase Hosting" here).
   Copy the `firebaseConfig` values.
7. **Authentication → Settings → Authorized domains**: `localhost` and `<project>.web.app` are there by default.
   Add your own domain later if you connect one.

## 3. Cloudinary (images)
1. Sign up free at https://cloudinary.com. Dashboard shows your **Cloud name**.
2. **Settings → Upload → Upload presets → Add upload preset**:
   - Signing mode: **Unsigned**
   - Folder: `cinevault`
   - Allowed formats: `jpg,png,webp`
   - Incoming transformation: `c_limit,w_1600,h_1600` (caps image size)
3. Save and copy the **preset name**.

An unsigned preset lets anyone who finds its name upload into that folder (a free-plan risk, not a data risk), which is
why the format and size limits matter. Never put your Cloudinary **API secret** in `.env`.

## 4. Fill in `.env`
```bash
cp .env.example .env
```
Set the six `VITE_FIREBASE_*` values, `VITE_ADMIN_UID` (your UID), `VITE_ADMIN_PATH` (e.g. `studio-x7k2`),
`VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`, and `VITE_DEMO=false`.

> `.env` keeps secrets out of **git**. Vite still bakes every `VITE_*` value into the built site, so only public values
> belong there. Firebase web config is designed to be public; the rules are the lock.
> Never commit `.env` (it is in `.gitignore`).

## 5. Rules and deploy
```bash
npm install -g firebase-tools
firebase login
```
1. Edit `.firebaserc`: replace `YOUR_FIREBASE_PROJECT_ID` with your project id.
2. Edit `firestore.rules`: replace `REPLACE_WITH_YOUR_ADMIN_UID` with your UID.
3. Publish the rules, build and deploy:
```bash
firebase deploy --only firestore:rules
npm test && npm run build
firebase deploy --only hosting
```
Your site is live at `https://<project-id>.web.app`; admin login at `https://<project-id>.web.app/<VITE_ADMIN_PATH>`.

## 6. First run in production
1. Open the admin URL, sign in, and import `cinevault-sample.json` (or add movies one by one). Check the Dashboard.
   The import page accepts drag-and-drop of several files at once, pasted JSON text, a single movie object, an array, or `{ "movies": [] }`, and warns about duplicates before anything is written.
2. Add posters in the movie form with **Upload** (Cloudinary) or paste any https image URL.
3. Open the public site in a private window: the movies appear.

## 7. Production-ready checklist
- [ ] `firestore.rules` deployed with **your real UID** (Firebase console → Firestore → Rules → **Rules Playground**:
      an unauthenticated *write* to `catalogue/test` must be **denied**; a *read* must be **allowed**).
- [ ] Authentication: Email/Password (and optionally Google) enabled; **your admin account has a long unique password**.
- [ ] Rules Playground: a *signed-in non-admin* user **cannot write** `catalogue/test` or `meta/catalogue`, but **can** write their own `users/<their uid>`.
- [ ] Create a test visitor account: sign in, favourite a movie, sign out and in again on another browser: the favourite is there. Rate a movie: the Viewers badge appears.
- [ ] `.env` is not in git; `VITE_DEMO=false`; no Cloudinary secret anywhere.
- [ ] Cloudinary preset is **unsigned + restricted** (formats, folder, size).
- [ ] `npm test` and `npm run build` pass; deployed with `firebase deploy --only hosting`.
- [ ] Private window: the public site works; `/<admin path>/dashboard` redirects to the login page; wrong password
      shows an error; correct login reaches the dashboard.
- [ ] Add a test movie, confirm it appears on the public site, then delete it.
- [ ] Export a backup JSON and store it somewhere safe.
- [ ] Optional: connect a custom domain (Hosting → Add custom domain) and add it to Auth → Authorized domains.

## 8. Day-to-day
- **Add/edit/delete**: admin → Movies. **Bulk**: Import / Export: drag and drop several files, or paste JSON. Everything is validated
  and checked for duplicates (same id, or same title + year under a different id) **before** anything is written, so you can import
  only the new movies or knowingly overwrite. *Merge* adds/updates by id; *Replace* swaps the whole catalogue.
- **After each change** the catalogue version increases; visitors pick up changes on their next visit.
- **Backups**: Export all movies as JSON regularly. It re-imports as-is.
- **Usage**: Firebase console → Firestore → Usage. On Spark, going over a daily limit pauses the feature until it
  resets (you are never billed).

## JSON format (import / export)
An array of movies; every movie has a `section` (`past`, `streaming`, `upcoming`). Download the template or sample
from the admin Import page (also in `public/samples/`).

| Field | Required | Notes |
| --- | --- | --- |
| `section` | yes | `past` \| `streaming` \| `upcoming` |
| `id` | yes | unique; letters, numbers, `-`, `_` |
| `title`, `year`, `lang`, `category`, `genres[]`, `synopsis` | yes | `lang` and `category` must be from the app's lists (`src/config/constants.js`) |
| `ott[]` | streaming only | `{ "p": "Netflix", "s": "verified\|unverified\|unavailable", "web": "", "app": "" }` Optional `"checked": "2026-11-24"` = when you last verified it (see below). |
| `status` | upcoming only | `scheduled`, `post-production`, `in-production`, `announced` (default) |
| `releaseDate` | no | `2027-03-25` |
| `era` | no | automatic: classic ≤1989, modern-classic 1990-2019, recent, current (last 2 years), upcoming |
| `parentGuide` | no | `{ "children": "safe\|with-parental-guidance\|not-recommended", "age": "13+", "reason": "", "concerns": [] }` |
| `learning[]`, `watchFor[]`, `historicalImportance`, `why` | no | |
| `imdb`, `duration`, `country`, `director`, `cast[]`, `original`, `trailer` | no | `trailer` = YouTube id or link |
| `poster`, `backdrop` | no | https image URLs (Cloudinary or any host) |
| `featured`, `must`, `gem`, `trending` | no | booleans: home carousel, Must Watch, Hidden Gems, Trending |
| `collections[]`, `similar[]`, `added` | no | |

Keys starting with `_` (e.g. `_note`) are ignored on import.

## Project structure
```
src/config      env.js (reads .env), constants.js (languages, platforms, labels)
src/lib         pure logic: catalogue (shards, era), validate, filters, reco, cloudinary   ← unit-tested
src/services    index.js (the only backend door), firebaseService.js, demoService.js
src/store       Redux Toolkit: catalogue, auth, user (local lists), ui (filters, toast)
src/components  Layout, Select (custom dropdown), MovieCard, Rail, Carousel, MovieDialog, FilterPanel…
src/pages       public pages
src/admin       login-only entry, dashboard, movie form, import/export, image upload
public          manifest, service worker, icons, samples/
firestore.rules · firebase.json · .firebaserc · .env.example
tests/          npm test
```

## Troubleshooting
- **Rating says "Not allowed. Is your email verified?"**: open the verification email, then tap *I've verified my email* in the movie dialog. If rules were not redeployed after this update, run `firebase deploy --only firestore:rules`.
- **Everything stopped working after turning on App Check enforcement**: the site key is missing from the deployed build (`VITE_APPCHECK_SITE_KEY`), or the debug token was not registered for local dev. Switch enforcement off in the console, fix, then re-enable.
- **TMDB search fails**: check the key (a v3 key or a v4 read-access token), and that the browser allows requests to api.themoviedb.org.
- **Toast "Account sync isn't switched on yet"**: `firestore.rules` on Firebase is still the old version. Put your UID in
  `firestore.rules`, then run `firebase deploy --only firestore:rules`. The toast shows once per session; the browser console
  prints the same fix. Also check Firestore Database exists and the project id in `.firebaserc` is yours.
- **No "Admin panel" link**: `VITE_ADMIN_UID` in `.env` must be exactly your User UID (Authentication → Users). Restart `npm run dev`
  or rebuild after editing `.env`.
- **"Setup needed" screen**: a `VITE_*` value is empty in `.env`. Restart `npm run dev` after editing `.env`.
- **"Missing or insufficient permissions" when saving**: `firestore.rules` still has the placeholder UID, was not
  deployed, or `VITE_ADMIN_UID` is a different user than the one you signed in with.
- **Login says wrong password**: check the email/password, or use **Forgot password?**. Admin accounts are created in Authentication → Users.
- **"This sign-in method is not enabled"**: enable Email/Password (and Google) under Authentication → Sign-in method.
- **Google popup blocked/closed**: allow popups for the site; add your domain under Authentication → Settings → Authorized domains.
- **Rating fails with a permission error**: redeploy `firestore.rules` (`firebase deploy --only firestore:rules`). The ratings rules need the latest version.
- **A visitor's lists did not sync**: they sync after sign-in and 1.5 s after each change; check the browser is online. Lists always stay on the device as a copy.
- **Images won't upload**: check the cloud name and preset name, and that the preset is *Unsigned*.
- **Trailer error 153 in development**: use `http://localhost:5173` (not a `file://` page).
- **Old data after an update**: the browser caches the catalogue by version; it refreshes when you save in admin.
