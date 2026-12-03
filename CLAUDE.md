# media-library-page: instructions for AI sessions

A static web page (installable to the phone home screen) that browses the owner's private media library with no AI usage. Code only: this repo is PUBLIC, so it must never contain library data, titles, tokens or email addresses.

## How it works
- Hosted on GitHub Pages from `main`, root folder. No build step, no dependencies, plain ES modules. Keep it that way: the owner works phone-only and cannot run build tools.
- The data is the plain-text files in the private repo `erpbridge/media-library` (top-level `data/*.txt` only). The page reads them through the GitHub API with a fine-grained token the owner pastes in once. Reading needs Contents: Read; stage 4a writes need Contents: Read and write on that one repo (a read-only token still works for everything else and the editor then says the token cannot write). The token lives in the browser's localStorage and goes only to api.github.com (the CSP in `index.html` enforces this).
- Sync = one tree request, then download only files whose blob sha changed. The parsed text is cached in localStorage so the page works offline. `sw.js` caches the page's own files.
- Row format and rules: the framework repo `erpbridge/media-library-framework`, `docs/SCHEMA.md` (Title | Media Type | Status | Detail; `#` comments; 3 or 4 fields). `js/parse.js` implements it. The private repo's `procedures/` are newer than the framework docs and win on any conflict (the framework SCHEMA.md still describes snooze facts in Detail; since 2026-11-10 they are fields in the identifiers file).
- Identifiers: `data/identifiers/identifiers.txt` (Title | Media Type | Field | Value, one value per line) is fetched too and attached to each row as `row.ids` (e.g. `ids.IMDb`, `ids.SnoozedOn`, `ids.SnoozeCount`, `ids.WasQueue`). Snooze revisit is never stored: SnoozedOn + 30 x 2^(SnoozeCount-1) days (`snoozeOf()` in `js/status.js`).

## Module contract
A module is one file in `js/modules/` with a default export `{ id, title, render(container, ctx) }`. `ctx.library` is `{ rows, problems, byFile, syncedAt }` where each row is `{ title, type, status, detail, file, ids }`. `ctx.resync()` triggers a sync; `ctx.say(msg, kind)` sets the status line; `ctx.editRow(row, host)` opens the status editor under a row (pass `ctx` to `rowItem` in `js/ui.js` to get a Change button); `ctx.updateFile(path, sha, text)` is called after a write to refresh cache and screen. Add a module by creating the file and adding its filename to `js/modules/registry.js`. Do not edit the shell (`app.js`) to add features.

## Rules
- Build DOM with `js/dom.js` `el()` (textContent only). Never use innerHTML or inline scripts or inline styles: library text must never run as markup, and the CSP forbids them.
- Use relative URLs everywhere (the site lives under a sub-path).
- Do not add third-party scripts or libraries. Do not add network calls to any host except api.github.com without the owner's approval and a CSP change.
- Never commit real library data, screenshots of it, or tokens. Tests use invented rows only (`tests/`). To test against real data, point a scratch script at a local clone of the private repo outside this repo.
- Commits: `git config user.name Claude`, `git config user.email noreply@anthropic.com`.
- Verify before saying done: `node tests/parse.test.mjs`, `node tests/search.test.mjs` and `node tests/status.test.mjs`, and a headless-browser run with a mocked GitHub API when the shell or data layer changes. The CSP blocks string-eval, so use locator waits, not `wait_for_function`.
- Write docs for AI readers. The owner does not read them.

## Stages (build in order; each stage is usable on its own)
1. DONE: core and reader (token setup, sync, offline cache, Overview module).
2. DONE: Browse module (`js/modules/browse.js`; pure logic in `js/search.js`, tested by `tests/search.test.mjs`): word search over title + detail, filters for status, media type and decade (decade comes from the title's year tag), 100 rows per page. Filter state is kept at module level so it survives tab switches and syncs.
3. DONE: Status module (`js/modules/status.js`; pure logic in `js/status.js`, tests in `tests/status.test.mjs`): Queue (type/decade filters, "Pick one for me"), In progress (position shown from Detail), Snoozed (due dates computed). Verified against `tools/snooze_due.py --due` in the private repo.
4. Recording (writes). Owner decisions 2026-12-03: AI is optional (the page works alone); read-and-write token on the data repo accepted; build in order of risk.
   - 4a DONE: change the STATUS of one existing row in place (`js/edit.js` pure rules + `tests/edit.test.mjs`; `js/actions.js` UI; `readFile`/`writeFile` in `js/github.js`). One commit per change via the Contents API, always on a fresh read of the file (never the cache), one line replaced, sha-checked, one retry on conflict. Commit message: `PAGE: <Title> [<Type>]: <Old> -> <New> (<detail>) at Stephen's instruction (page-made)`. Detail rules: Completed and Queue empty; In Progress on a finite type needs a position ("Position unknown" if unknown), on an ongoing feed (YouTube Channel, Webcomic, Podcast) empty; Blocked/Dropped take an optional reason; no pipes. Completed on an ongoing feed needs an explicit tick (MEDIA_TYPES: it claims the catalog concluded). NOT handled, the editor says an AI session must do these: Snoozed rows, Comics (containers; COMPLETION CONFIRMATION in CORE 4), Queue/Completed rows whose Detail holds notes, and any new row. Never deletes. Verified by running the private repo's `tools/check_data.py` and `git diff` on a scratch copy after real page runs.
   - 4b: rough requests for new titles written to an inbox file in the data repo for an AI session (or the owner) to finish: lookups, naming, placement, identifiers.
   - 4c (only if still wanted): owner types an exact new row; the page would have to port the full rules (NAMING year rules, FILES routing, sorted insertion, duplicate check incl. word-order variants, identifiers) because `check_data.py` cannot run in the page.
   Page-made commits are reviewed by the Claude and Muse sessions at session start like each other's (CONTRIBUTORS 6).
5. Discovery: serve rounds from an AI-generated pool of vetted candidates (a file in the private repo), re-check each candidate against current rows at serve time (including word-order and franchise-prefix title variants), record answers through stage 4.
6. Optional TMDB/Trakt lookups, only if still wanted after stage 5.

## Not decided yet
Where the candidate pool file lives and its row format; whether 4b/4c get built.
