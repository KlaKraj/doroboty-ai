import { describe, expect, it } from "vitest";
import { assessApplication, assessRequirement, isConcrete, requirementStems } from "./evidence";
import { initialState, SCENARIO_REQUIREMENTS } from "./model";

describe("requirement evidence rule", () => {
  it("folds Polish inflection and diacritics into short stems", () => {
    expect(requirementStems("Badania z użytkownikami")).toEqual(["badan", "uzytk"]);
    expect(requirementStems("Wpływ na wyniki")).toEqual(["wplyw", "wynik"]);
  });
  it("treats numbers and first-person past tense as concrete, but not 'problem'", () => {
    expect(isConcrete("Wdrożyłam automatyzację reklamacji.")).toBe(true);
    expect(isConcrete("Skróciło czas o 25%.")).toBe(true);
    expect(isConcrete("Rozwiązuję każdy problem z pasją.")).toBe(false);
  });
  it("prefers an example over a declaration and reports its source", () => {
    const result = assessRequirement("Badania z użytkownikami", {
      answer: "Lubię badania z użytkownikami.",
      cv: "2024: przeprowadziłam badania z 12 użytkownikami.",
    });
    expect(result).toMatchObject({ status: "example", source: "cv" });
    expect(result.quote).toContain("12 użytkownikami");
    expect(assessRequirement("Wpływ na wyniki", { answer: "Nic o tym.", cv: "Brak." }).status).toBe(
      "missing",
    );
  });
  it("separates the prepared scenario applications", () => {
    const statuses = Object.fromEntries(
      initialState().applications.map((a) => [
        a.candidateName,
        assessApplication(SCENARIO_REQUIREMENTS, a).map((x) => x.status),
      ]),
    );
    expect(statuses).toEqual({
      "Marek Nowak": ["example", "example", "missing"],
      "Julia Mazur": ["claim", "claim", "claim"],
      "Kamil Dąbrowski": ["example", "missing", "example"],
      "Ewa Lis": ["claim", "example", "missing"],
      "Paweł Kaczmarek": ["claim", "claim", "missing"],
    });
  });
});
