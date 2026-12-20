// Experiment E1 session: two sets of six anonymised June applications, one shown as today's list and
// one with I3 requirement labels. Data and labels come from the E1 prototype in the course vault; the
// outcome key is never bundled with the app. Output columns match the original E1 session CSV.
import { z } from "zod";
import raw from "./data/e1-sets.json";
import type { EvidenceStatus } from "./evidence";

const labelSchema = z.object({ s: z.enum(["przyklad", "deklaracja", "brak"]), q: z.string() });
const candidateSchema = z.object({
  code: z.string().regex(/^[AB]\d$/),
  score: z.number().int().min(0).max(100),
  answer: z.string().min(1),
  profile: z.string().min(1),
  portfolio: z.string().min(1),
  crit: z.array(labelSchema).length(3),
});
const setSchema = z.object({
  title: z.string(),
  task: z.string(),
  req: z.string(),
  note: z.string(),
  crit: z.array(z.string()).length(3),
  cands: z.array(candidateSchema).length(6),
});
export const e1Data = z
  .object({ sets: z.object({ Apply: setSchema, Build: setSchema }) })
  .strict()
  .parse(raw);

export type E1Role = keyof typeof e1Data.sets;
export type E1Version = "today" | "labels";
export type E1Set = z.infer<typeof setSchema>;
export type E1Candidate = z.infer<typeof candidateSchema>;

export const E1_PICKS = 2;
export const versionLabels: Record<E1Version, string> = {
  today: "lista dzisiejsza",
  labels: "lista z oznaczeniami",
};
const statusMap = { przyklad: "example", deklaracja: "claim", brak: "missing" } as const;
export function e1Status(s: z.infer<typeof labelSchema>["s"]): EvidenceStatus {
  return statusMap[s];
}

/** Four counterbalanced orders: role and list version rotate between participants. */
export const E1_ORDERS: readonly (readonly [[E1Role, E1Version], [E1Role, E1Version]])[] = [
  [
    ["Apply", "today"],
    ["Build", "labels"],
  ],
  [
    ["Apply", "labels"],
    ["Build", "today"],
  ],
  [
    ["Build", "today"],
    ["Apply", "labels"],
  ],
  [
    ["Build", "labels"],
    ["Apply", "today"],
  ],
];
export function orderLabel(index: number) {
  const [[r1, v1], [r2, v2]] = E1_ORDERS[index];
  return `${index + 1} · ${r1} na liście ${v1 === "today" ? "dzisiejszej" : "z oznaczeniami"}, potem ${r2} na liście ${v2 === "today" ? "dzisiejszej" : "z oznaczeniami"}`;
}
export const E1_GROUPS = [
  "firma 1–100 osób · nietechniczny",
  "firma 1–100 osób · techniczny",
  "firma 101+ osób · nietechniczny",
  "firma 101+ osób · techniczny",
] as const;
export const DIFFICULTY_LABELS = [
  "bardzo łatwo",
  "raczej łatwo",
  "ani łatwo, ani trudno",
  "raczej trudno",
  "bardzo trudno",
] as const;

export type E1Event = { ms: number; type: "profil" | "pokaz" | "wybor" | "odznacz"; value: string };
export type E1Pick = { code: string; position: number; ms: number; question: string };
export type E1SetResult = {
  step: 1 | 2;
  role: E1Role;
  version: E1Version;
  picks: E1Pick[];
  totalMs: number;
  difficulty: number;
  events: E1Event[];
};
export type E1Session = { participant: string; group: string; order: number; sets: E1SetResult[] };

export const E1_COLUMNS = [
  "uczestnik",
  "typ_firmy",
  "kolejnosc",
  "zestaw_nr",
  "rola",
  "ekran",
  "kod_aplikacji",
  "osoba",
  "czas_wyboru_s",
  "czas_zestawu_s",
  "trudnosc_decyzji_1_5",
  "otwarcia_profilu",
  "klikniecia_pokaz_w_aplikacji",
  "pytanie_na_rozmowe",
  "zdarzenia",
] as const;

function cell(value: string | number) {
  let text = String(value);
  // Spreadsheets run typed text that starts with these characters as a formula; keep it as text.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** One row per chosen person, as in the original E1 prototype export. */
export function e1Csv(session: E1Session) {
  const rows: (string | number)[][] = [];
  for (const set of session.sets) {
    const profileOpens = set.events.filter((e) => e.type === "profil").length;
    const showClicks = set.events.filter((e) => e.type === "pokaz").length;
    const events = set.events.map((e) => `${e.ms}ms:${e.type}:${e.value}`).join(" | ");
    for (const pick of set.picks) {
      rows.push([
        session.participant,
        session.group,
        session.order + 1,
        set.step,
        set.role,
        versionLabels[set.version],
        pick.code,
        `Osoba ${pick.position}`,
        seconds(pick.ms),
        seconds(set.totalMs),
        set.difficulty,
        profileOpens,
        showClicks,
        pick.question.replace(/\s+/g, " ").trim(),
        events,
      ]);
    }
  }
  return [[...E1_COLUMNS], ...rows].map((row) => row.map(cell).join(",")).join("\n");
}

/** Split text around the first occurrence of a quote so the screen can highlight it. */
export function splitQuote(text: string, quote: string | null) {
  if (!quote) return null;
  const at = text.indexOf(quote);
  if (at < 0) return null;
  return [text.slice(0, at), quote, text.slice(at + quote.length)] as const;
}
