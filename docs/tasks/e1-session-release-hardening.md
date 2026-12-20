# E1 session release hardening

## Intent and scope

A production-readiness pass before sharing the prototype found three ways the moderated E1 session (`/#/app/badanie-e1`, OPS-12) could fail once other people run it outside the development machine:

- the session is kept only in React state, so an accidental reload or tab close during a session silently discards the record;
- the CSV download revoked its object URL immediately after `click()`, which some browsers treat as a cancelled download;
- moderator-typed text (participant code, interview question) starting with `=`, `+`, `-` or `@` would be run as a formula when the CSV is opened in a spreadsheet.

Out of scope: persisting sessions beyond the tab, warning on in-app navigation, dependency upgrades, deployment.

## Decisions

- While the session is past setup (task, between sets, end screen), a `beforeunload` listener asks the browser to confirm leaving. The browser shows its own generic dialog; the setup screen keeps its existing "do not reload" note. The listener is removed on restart.
- The CSV download reuses `downloadText` from settings (revoke after 1 s), keeping the UTF-8 BOM, file name and MIME type unchanged.
- In the CSV, string cells starting with `=`, `+`, `-`, `@`, tab or carriage return get a leading apostrophe; carriage returns also trigger quoting. Numeric cells and generated values (times, codes, events) are unchanged, so the original E1 columns and analysis stay the same.

- `docs/release.md` records the release, smoke check, rollback, incident owner and capacity assumptions confirmed by Klaudia on 2026-12-20. Hosting changed from the first Vercel plan to Netlify (Git-connected project, production branch `feature/wybor-z-dowodami`); `netlify.toml` pins the build command, publish directory and Node 24. It changes no behavior; FEATURES.md was reviewed and only OPS-12 needed updating.

## Acceptance criteria

- Reloading during a session triggers the browser's leave confirmation; the setup screen does not.
- The downloaded file is still `E1-sesja-<kod>.csv` with the original columns.
- A participant code `=HYPERLINK(1)` is exported as `'=HYPERLINK(1)`; a question `-1+2` as `'-1+2`.

## Validation

2026-12-20, Node 24.24.0: `format:check`, `design-system:check`, `lint`, `typecheck`, `test` (38 unit tests, incl. the new CSV formula case), `verify:packet`, `build` passed. Browser journeys: 37 passed in the installed Microsoft Edge via a temporary uncommitted `channel: "msedge"` override (Playwright Chromium is not provisioned), including the new reload-warning test in `tests/e2e/shortlist-e1.spec.ts`. The official Chromium project and `./scripts/verify` were not run. `npm audit --omit=dev`: 0 vulnerabilities. The readiness assessment is in `docs/production-readiness.html`; `.prettierignore` excludes that generated file.
