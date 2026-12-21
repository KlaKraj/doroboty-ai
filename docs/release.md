# Release plan (Netlify, course prototype)

Audience: Klaudia and the AI Product Heroes course leads. Data is synthetic only (see `SECURITY.md`); the app is static, has no server, accounts or secrets, and stores state in each visitor's browser. Production builds send product analytics to PostHog (see below).

## Release a known version

1. Before pushing, run `./scripts/verify` (or `npm run check`) locally; it must pass.
2. Push the reviewed commit to the Netlify production branch (`feature/wybor-z-dowodami` of `KlaKraj/doroboty-ai`, project `doroboty-ai-6u7i`, URL `https://doroboty-ai-6u7i.netlify.app`). Record its short SHA. Pushes to other branches, including `main`, do not change production. If no new deploy for that SHA appears in the Netlify versions list within a few minutes, open the current production deploy and start a new deploy from its **⋯** menu.
3. Build settings live in `netlify.toml`: `npm run build`, publish directory `dist`, `NODE_VERSION = "24"` (matches `.nvmrc`). They override the dashboard fields. The only environment variables are the public PostHog project token and host (`VITE_PUBLIC_POSTHOG_PROJECT_TOKEN`, `VITE_PUBLIC_POSTHOG_HOST`), also in `netlify.toml`; no secrets are needed. Local builds and browser tests run without them, so they send nothing.
4. No redirects are needed: routes use `HashRouter` (`/#/...`) and Vite `base: "./"`, so every route is served by `index.html`.
5. In the Netlify versions list, confirm the newest production deploy shows `<production branch>@<SHA from step 2>` and is Live.

The production branch is set in Netlify: settings (sliders icon) → Manage → Versions and previews → Production branch → **Change** (for example to `main` after merging). Branch previews stay at **No other branches**.

## Smoke check right after publishing (about 3 minutes)

On the production URL (`https://<project-name>.netlify.app`), in a private window:

1. The home page loads over HTTPS, without a blank screen or console errors.
2. Pick the employer persona (Karolina Wiśniewska) in the role picker, open `/#/app/oferty`, then an offer and "Wybierz osoby do rozmowy": requirement statuses render and two people can be chosen.
3. Switch to the operator persona ("Prowadzący") and open "Sesja E1" (`/#/app/badanie-e1`): start a session with code `TEST`, finish both sets, download the CSV and open it; columns match the E1 export.
4. Reload any deep link (for example an offer URL): the same screen returns.
5. In PostHog (EU cloud, project "Default project", id 411761) → **Activity**: within a minute the visit shows a `$pageview` for the home page, a new `$pageview` after moving to another hash route, and `$autocapture` for a click.

Rollback condition: any step fails on production but passed locally for the same SHA.

## Roll back

1. Netlify → versions list → open the last good production deploy → **Publish deploy** (labels from the Netlify docs; the new project view may name it differently). This is instant and does not rebuild.
2. Auto publishing stays on, so the next push would replace the restored version. To keep it while fixing, choose **Lock to stop auto publishing**; after the fix, **Unlock to start auto publishing**.
3. Alternatively push a revert commit to the production branch.

A rollback cannot affect user data: there is no server-side data. Visitors keep their own browser state; a version with a different storage schema shows the existing "cannot read save" recovery screen instead of overwriting it.

## Incident response

- Owner: Klaudia (repository and Netlify project owner). Contact: course channel.
- First steps: reproduce on the production URL → check the Netlify deploy status and deploy log → if the last release caused it, roll back (above) → tell the course leads in the course channel what changed and when it is fixed.
- Failed deploys: shown in the Netlify versions list with a red dot, "Deploy failed", **View deploy** (log) and **Retry** — verified on 2026-12-21 with a deliberately failing test branch. This project posts no commit statuses to GitHub and Netlify email notifications require a paid plan, so nobody is notified automatically: after every push, open the versions list and run the smoke check.
- Errors: the app has no server logs. Uncaught React render errors and explicit warnings for rejected prototype actions are sent to PostHog (Error tracking, Logs) in production; other runtime problems appear only in the browser console of the person reporting them. Storage problems are shown in the UI with an export option.

## Capacity and cost

Static files only (~2.3 MB per first visit). The Netlify Free plan has 300 credits per month with a hard limit and is never charged; each production deploy costs 15 credits and bandwidth 20 credits per GB. Expected use (a handful of visitors, a few deploys a month) stays far below the limit. Push to the production branch only when releasing, to avoid spending credits on every commit. No paid services are used; PostHog runs on its free plan.
