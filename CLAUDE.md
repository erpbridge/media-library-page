# media-library-page: instructions for AI sessions

A static web page (installable to the phone home screen) that browses the owner's private media library with no AI usage. Code only: this repo is PUBLIC, so it must never contain library data, titles, tokens or email addresses.

## How it works
- Hosted on GitHub Pages from `main`, root folder. No build step, no dependencies, plain ES modules. Keep it that way: the owner works phone-only and cannot run build tools.
- The data is the plain-text files in the private repo `erpbridge/media-library` (top-level `data/*.txt` only). The page reads them through the GitHub API with a read-only fine-grained token the owner pastes in once. The token lives in the browser's localStorage and goes only to api.github.com (the CSP in `index.html` enforces this).
- Sync = one tree request, then download only files whose blob sha changed. The parsed text is cached in localStorage so the page works offline. `sw.js` caches the page's own files.
- Row format and rules: the framework repo `erpbridge/media-library-framework`, `docs/SCHEMA.md` (Title | Media Type | Status | Detail; `#` comments; 3 or 4 fields). `js/parse.js` implements it. The private repo's `procedures/` are newer than the framework docs and win on any conflict (the framework SCHEMA.md still describes snooze facts in Detail; since 2026-11-10 they are fields in the identifiers file).
- Identifiers: `data/identifiers/identifiers.txt` (Title | Media Type | Field | Value, one value per line) is fetched too and attached to each row as `row.ids` (e.g. `ids.IMDb`, `ids.SnoozedOn`, `ids.SnoozeCount`, `ids.WasQueue`). Snooze revisit is never stored: SnoozedOn + 30 x 2^(SnoozeCount-1) days (`snoozeOf()` in `js/status.js`).

## Module contract
A module is one file in `js/modules/` with a default export `{ id, title, render(container, ctx) }`. `ctx.library` is `{ rows, problems, byFile, syncedAt }` where each row is `{ title, type, status, detail, file, ids }`. `ctx.resync()` triggers a sync. Add a module by creating the file and adding its filename to `js/modules/registry.js`. Do not edit the shell (`app.js`) to add features.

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
4. Recording (writes). Needs a token with write access to the data repo, so it changes the security model: ask the owner first. Must reimplement the rules `tools/check_data.py` enforces in the private repo (sort by title string in plain character order, duplicates keyed on title + media type, deterministic file routing, snooze math, title and year naming). Prefer appending to an inbox file for an AI session to merge. Use a stronger model for this stage and verify against `check_data.py` output.
5. Discovery: serve rounds from an AI-generated pool of vetted candidates (a file in the private repo), re-check each candidate against current rows at serve time (including word-order and franchise-prefix title variants), record answers through stage 4.
6. Optional TMDB/Trakt lookups, only if still wanted after stage 5.

## Not decided yet
Where the candidate pool file lives and its row format; whether the page ever gets write access.
