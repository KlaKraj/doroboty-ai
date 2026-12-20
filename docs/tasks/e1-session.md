# Moderated E1 session in the app (I3, full experiment path)

## Intent and scope

The Supersprint tree routes idea I3 to experiment E1: "Does a recruiter with I3 labels pick the people the company continued with, and faster?". The employer shortlist (EMP-11) only shows the labelled list on synthetic applicants. This task brings the full E1 protocol into the app so a session can run from it:

- both list versions (today's list and the list with labels) on the same participant, counterbalanced in four orders;
- the real E1 material: two roles (Apply, Build), six anonymised June applications each, with the labels prepared for E1;
- the measures named in the plan: picks, time to each pick and to the end of the set, difficulty 1–5, profile opens, "show in application" clicks, one interview question per pick, event log;
- a CSV export with exactly the columns of the original E1 prototype, so the analysis plan stays unchanged.

The task the participant performs: in each set, choose 2 of 6 people for an interview, write one question for each, rate how hard the decision was. Result the moderator sees: the post-task questions and a session record to download or copy.

Out of scope: the outcome key (it never ships with the app; hits are scored after the session), human double labelling (still the first step of the decision), real AI labelling, storage of sessions beyond the tab.

## Product and data decisions

- Route `/#/app/badanie-e1` is available to the operator persona ("Prowadzący") and linked from the operator navigation as "Sesja E1".
- `data/e1-sets.json` is copied verbatim from the E1 prototype data block (sets, ad text, criteria, candidates, labels). It contains no outcome fields; a unit test asserts the allowed keys and absence of outcome words.
- Labels map to the shared evidence marks: przyklad → "Jest konkretny przykład", deklaracja → "Tylko deklaracja", brak → "Brak w aplikacji". "Pokaż w aplikacji" highlights the quoted sentence in the profile (opening it) or in the answer, as in the original.
- Today's list shows the same cards without the labels block and legend. Match Score is visible in both versions with its existing meaning.
- A third pick is disabled with a reason; "Gotowe" requires two picks and a difficulty rating. Interview questions are optional, as in the original.
- Session state is held only in React state for the tab; the setup screen warns not to reload.

## Design and reuse

Reuses the shortlist cards, EvidenceMark, evidence rows, sticky selection bar, record-sheet, MatchScore, Field, Input, FormSelect, Textarea, Checkbox and Button. New CSS (`e1.css`) adds only reading styles: the ad sheet, answer text, profile disclosure, pink highlight, the 1–5 scale (native radios in ink-contoured pills, pink when selected) and the CSV preview. No new colour family; the kit is unchanged.

## Acceptance criteria

- Setup captures participant code, order and company type; order 1–4 rotates role and list version so each participant sees each version once.
- The labelled set shows the legend, three criteria per person with status, quote and "Pokaż w aplikacji"; today's set shows neither.
- Exactly two picks; the third is disabled; "Gotowe" stays disabled until a difficulty is chosen.
- After two sets the end screen shows the three post-task questions and offers download (`E1-sesja-<kod>.csv`, UTF-8 with BOM) and copy; columns match the original prototype.
- Keyboard operable; no Axe WCAG 2 A/AA violations in the session area; 390px without horizontal overflow.

## Validation (2026-12-20, branch `feature/wybor-z-dowodami`)

- Passed under Node 24.24.0: `format:check`, `design-system:check`, `lint`, `typecheck`, `test` (37 unit tests, incl. 5 for E1 data, orders, CSV and highlight), `verify:packet`, `build`.
- Browser journeys: all 36 passed in the installed Microsoft Edge (temporary uncommitted `channel: "msedge"` override, because Playwright Chromium is not provisioned). New `tests/e2e/shortlist-e1.spec.ts` covers the employer shortlist (with Axe) and a full E1 session including the CSV download (with Axe on the labelled set). The official Chromium project and `./scripts/verify` were not run.
- Manual pass in Edge at 1280px and 390px: order 2 (Apply with labels, then Build today), highlight in profile, locked third pick, difficulty gate, CSV content; console clean; no horizontal overflow.
- Not checked: screen reader; a real session with a recruiter (none has taken place).
