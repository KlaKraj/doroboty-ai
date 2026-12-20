# Employer shortlist with requirement evidence (I3 prototype path)

## Intent and scope

Prototype path for the AIPH3 Supersprint decision (week 2, idea I3, test E1): an employer chooses two people for a first conversation while seeing, for every requirement of the job, whether the application gives a concrete example, only a declaration, or nothing. Each status leads to the sentence it rests on.

Task the participant performs: as Karolina Wiśniewska (BrightLabs) open "AI Product Manager", go to "Wybierz osoby do rozmowy", read the statuses and quotes, pick exactly two people and invite them. Result they see: a confirmation naming both invited people (their stage becomes "Zaproszenie na rozmowę") and how many people still wait for an answer, by name. The invited candidate sees the new stage in their own application list.

Out of scope: real AI labelling, closing the process with remaining people, notifications, recruiter analytics, changing the hiring stage model.

## Product and data decisions

- Jobs gain optional employer-authored `requirements` (up to 5 short phrases). The job editor exposes them as one line per requirement. Existing saves without the field stay valid.
- The prepared scenario adds three requirements to "AI Product Manager" and four synthetic candidates with submitted applications, so a choice of two from five is meaningful. All texts are synthetic.
- Statuses are computed in the browser by a deterministic text rule (`evidence.ts`): a sentence of the answer or CV mentions the requirement; it counts as an example when it also contains a number or a first-person past-tense verb. This is a simulation, labelled in the UI. It is not a model judgement, not evidence of model quality and not a probability of hiring.
- A new `invite` operation moves 1–5 applications of one company and one job from `submitted`/`reviewed` to `interview_invited`, recording the intermediate `reviewed` event so history validation is unchanged.
- Match Score stays visible with its existing meaning (simulated text fit). The list keeps submission order; it is not sorted by score or by evidence.

## Design and reuse

Poster People host composition: PageTitle, BackLink, Notice, one white r24 ink-contoured sheet per person (record-sheet recipe), MatchScore, Base UI Checkbox and Button, native disclosure styled like the application description summary. Status markers use word plus Lucide shape on ink/white/paper only; no new colour family. Only one primary action on the screen ("Zaproś …"). Kit remains unchanged.

## Acceptance criteria

- Route `/#/app/oferty/:id/wybor` is employer-only and limited to the employer's own job; unknown or foreign job shows NotFound.
- Every eligible application shows every requirement with status word, icon and, when present, a disclosure with the quoted sentence and its source (answer or CV).
- Exactly two selections enable the primary action; a third checkbox is disabled with a visible reason; deselecting re-enables.
- Inviting updates both stages atomically, persists after reload, focuses the confirmation and lists the people still waiting. Already invited/closed applications are shown separately, without a checkbox.
- Jobs without requirements explain how to add them; jobs with no waiting applications show an empty state.
- Works at 1280px and 390px without horizontal overflow, with keyboard only.
- FEATURES.md updated; unit tests for the evidence rule and the invite operation.

## Validation (2026-12-20, branch `feature/wybor-z-dowodami`)

- Passed under Node 24.24.0: `format:check`, `design-system:check` (67 files, kit unchanged), `lint`, `typecheck`, `test` (32 unit tests, incl. new evidence and invite tests), `verify:packet`, `build` (existing chunk-size warning only).
- Existing browser journeys: all 34 passed in the installed Microsoft Edge (Playwright `channel: "msedge"` via a temporary, uncommitted config override), because Playwright Chromium is not provisioned. This covers the existing candidate/employer flows, import/reset and the Axe checks with the new seed. The official Chromium project and `./scripts/verify` were not run. A browser journey with an Axe scan for EMP-11 was added later in `tests/e2e/shortlist-e1.spec.ts` (see `e1-session.md`).
- Manual browser pass in the dev server: Karolina → Moje oferty → "Wybierz osoby do rozmowy"; statuses match the unit-tested scenario; a third checkbox is disabled with the reason; inviting Kamil and Ewa focuses the confirmation listing both invited and the three waiting people; reload keeps both under "Już z decyzją"; Ewa sees "Zaproszenie na rozmowę" in her applications. 1280px and 390px without horizontal overflow; console clean.
- Environment note: the clone used Git for Windows `core.autocrlf=true`, which converted LF to CRLF and failed the kit hash and Prettier checks. Set `core.autocrlf=false` for this repository and restored the unchanged files with LF.
- Not checked: screen reader, Axe scan, intermediate widths, the job editor requirements field in the browser.
