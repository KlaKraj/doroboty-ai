import { describe, expect, it } from "vitest";
import { E1_COLUMNS, E1_ORDERS, e1Csv, e1Data, splitQuote, type E1Session } from "./e1";

describe("E1 session data", () => {
  it("ships two sets of six labelled applications without any outcome key", () => {
    for (const set of Object.values(e1Data.sets)) {
      expect(set.cands).toHaveLength(6);
      for (const c of set.cands)
        expect(Object.keys(c).sort()).toEqual([
          "answer",
          "code",
          "crit",
          "portfolio",
          "profile",
          "score",
        ]);
    }
    const text = JSON.stringify(e1Data);
    expect(text).not.toMatch(/continue|reject|"post"|outcome/i);
  });

  it("finds every quoted label inside the answer or the profile", () => {
    for (const set of Object.values(e1Data.sets))
      for (const c of set.cands)
        for (const label of c.crit)
          if (label.q) expect(c.answer.includes(label.q) || c.profile.includes(label.q)).toBe(true);
  });

  it("counterbalances role and list version across the four orders", () => {
    for (const [first, second] of E1_ORDERS) {
      expect(first[0]).not.toBe(second[0]);
      expect(first[1]).not.toBe(second[1]);
    }
    const labelled = E1_ORDERS.flatMap((o) => o.filter(([, v]) => v === "labels").map(([r]) => r));
    expect(labelled.sort()).toEqual(["Apply", "Apply", "Build", "Build"]);
  });
});

describe("E1 export", () => {
  const session: E1Session = {
    participant: "R01",
    group: "firma 1–100 osób · nietechniczny",
    order: 1,
    sets: [
      {
        step: 1,
        role: "Apply",
        version: "labels",
        picks: [
          {
            code: "A3",
            position: 3,
            ms: 41200,
            question: "Jak sprawdzałeś,\n jak ludzie korzystają?",
          },
          { code: "A1", position: 1, ms: 65000, question: 'Co znaczy "adopcja"?' },
        ],
        totalMs: 90000,
        difficulty: 2,
        events: [
          { ms: 12000, type: "pokaz", value: "A3#1" },
          { ms: 20000, type: "profil", value: "A1" },
          { ms: 41200, type: "wybor", value: "A3" },
        ],
      },
    ],
  };

  it("writes the original E1 columns, one row per chosen person", () => {
    const lines = e1Csv(session).split("\n");
    expect(lines[0]).toBe(E1_COLUMNS.join(","));
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      'R01,firma 1–100 osób · nietechniczny,2,1,Apply,lista z oznaczeniami,A3,Osoba 3,41.2,90.0,2,1,1,"Jak sprawdzałeś, jak ludzie korzystają?",12000ms:pokaz:A3#1 | 20000ms:profil:A1 | 41200ms:wybor:A3',
    );
    expect(lines[2]).toContain('"Co znaczy ""adopcja""?"');
  });

  it("keeps typed text that looks like a spreadsheet formula as plain text", () => {
    const typed: E1Session = {
      ...session,
      participant: "=HYPERLINK(1)",
      sets: [
        {
          ...session.sets[0],
          picks: [{ code: "A3", position: 3, ms: 1000, question: "-1+2" }],
        },
      ],
    };
    const row = e1Csv(typed).split("\n")[1].split(",");
    expect(row[0]).toBe("'=HYPERLINK(1)");
    expect(row[13]).toBe("'-1+2");
    expect(row[8]).toBe("1.0");
  });

  it("splits text around a quote for highlighting", () => {
    expect(splitQuote("abc def ghi", "def")).toEqual(["abc ", "def", " ghi"]);
    expect(splitQuote("abc", "x")).toBeNull();
    expect(splitQuote("abc", null)).toBeNull();
  });
});
