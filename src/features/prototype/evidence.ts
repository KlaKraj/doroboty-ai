// Deterministic simulation of requirement evidence. It is not a model judgement
// and must stay labelled as a prototype rule wherever it is shown.
export type EvidenceStatus = "example" | "claim" | "missing";
export type EvidenceSource = "answer" | "cv";
export type Evidence = {
  requirement: string;
  status: EvidenceStatus;
  quote?: string;
  source?: EvidenceSource;
};

export const evidenceLabels: Record<EvidenceStatus, string> = {
  example: "Jest konkretny przykład",
  claim: "Tylko deklaracja",
  missing: "Brak w aplikacji",
};

const stopwords = new Set(["oraz", "przez", "pracy", "praca", "jako", "który", "która"]);
const rank: Record<EvidenceStatus, number> = { missing: 0, claim: 1, example: 2 };

function fold(text: string) {
  return text.toLocaleLowerCase("pl").normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/g, "l");
}

export function requirementStems(requirement: string) {
  return fold(requirement)
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length >= 4 && !stopwords.has(word))
    .map((word) => word.slice(0, 5));
}

export function sentences(text: string) {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

// First-person past tense ("wdrożyłam", "poprowadziłem", "zrobiliśmy"); "problem" does not match.
const pastFirstPerson = /\p{L}(?:łem|łam|łyśmy|liśmy)(?=[^\p{L}]|$)/u;

export function isConcrete(sentence: string) {
  return /\d/.test(sentence) || pastFirstPerson.test(sentence.toLocaleLowerCase("pl"));
}

export function assessRequirement(
  requirement: string,
  texts: { answer: string; cv: string },
): Evidence {
  const stems = requirementStems(requirement);
  let best: Evidence = { requirement, status: "missing" };
  if (!stems.length) return best;
  for (const source of ["answer", "cv"] as const) {
    for (const sentence of sentences(texts[source])) {
      const words = fold(sentence).split(/[^\p{L}]+/u);
      if (!stems.some((stem) => words.some((word) => word.startsWith(stem)))) continue;
      const status: EvidenceStatus = isConcrete(sentence) ? "example" : "claim";
      if (rank[status] > rank[best.status]) best = { requirement, status, quote: sentence, source };
      if (best.status === "example") return best;
    }
  }
  return best;
}

export function assessApplication(
  requirements: readonly string[],
  application: { answer: string; cv: string },
) {
  return requirements.map((requirement) => assessRequirement(requirement, application));
}
