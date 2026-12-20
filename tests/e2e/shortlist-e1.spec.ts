import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";

async function choose(page: Page, name: string) {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: `Wejdź jako ${name}`, exact: true }).click();
}

test("employer shortlist shows requirement evidence and invites exactly two people", async ({
  page,
}) => {
  await choose(page, "Karolina Wiśniewska");
  await page.goto("/#/app/oferty");
  await page.getByRole("link", { name: "Wybierz osoby do rozmowy" }).first().click();
  await expect(page.getByRole("heading", { name: "Wybierz osoby do rozmowy" })).toBeVisible();
  await expect(page.locator(".shortlist-card")).toHaveCount(5);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .include(".shortlist")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole("checkbox", { name: "Wybierz do rozmowy: Kamil Dąbrowski" }).click();
  await page.getByRole("checkbox", { name: "Wybierz do rozmowy: Ewa Lis" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Wybierz do rozmowy: Julia Mazur" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Zaproś 2 osoby na rozmowę" }).click();
  await expect(page.getByRole("heading", { name: "Na rozmowę zaproszono 2 osoby" })).toBeFocused();
  await expect(page.getByText("Na odpowiedź nadal czekają 3 osoby")).toBeVisible();
  await page.reload();
  await expect(page.locator(".shortlist-card")).toHaveCount(3);
});

test("E1 session runs both list versions and exports the original CSV columns", async ({
  page,
}) => {
  await choose(page, "Prowadzący");
  await page.getByRole("link", { name: "Sesja E1" }).click();
  await page.getByLabel("Kod uczestnika (bez imienia i nazwiska)").fill("T01");
  await page.getByRole("button", { name: "Rozpocznij sesję" }).click();

  // Order 1: Apply on today's list, then Build with labels.
  await expect(page.getByText("Zestaw 1 z 2")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pokaż w aplikacji" })).toHaveCount(0);
  await page.getByRole("checkbox", { name: "Zapraszam na rozmowę: Osoba 1" }).click();
  await page.getByRole("checkbox", { name: "Zapraszam na rozmowę: Osoba 2" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Zapraszam na rozmowę: Osoba 3" }),
  ).toBeDisabled();
  const done = page.getByRole("button", { name: /^Gotowe/ });
  await expect(done).toBeDisabled();
  await page.getByLabel("Jedno pytanie, które zadam osobie 1").fill("Co było Twoją częścią?");
  await page.getByLabel("3 · ani łatwo, ani trudno").check();
  await done.click();
  await page.getByRole("button", { name: "Przejdź do drugiego zestawu" }).click();

  await expect(page.getByText("Zestaw 2 z 2")).toBeVisible();
  await expect(page.getByRole("list", { name: "Legenda statusów" })).toBeVisible();
  await page.getByRole("button", { name: "Pokaż w aplikacji" }).first().click();
  await expect(page.locator(".e1-mark").first()).toBeVisible();
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .include(".e1")
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByRole("checkbox", { name: "Zapraszam na rozmowę: Osoba 3" }).click();
  await page.getByRole("checkbox", { name: "Zapraszam na rozmowę: Osoba 5" }).click();
  await page.getByLabel("2 · raczej łatwo").check();
  await page.getByRole("button", { name: "Gotowe, zapraszam te osoby" }).click();

  await expect(page.getByRole("heading", { name: "Sesja zakończona" })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Pobierz zapis (CSV)" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("E1-sesja-T01.csv");
  const csv = (await readFile(await download.path(), "utf8")).replace(/^\ufeff/, "").split("\n");
  expect(csv[0]).toBe(
    "uczestnik,typ_firmy,kolejnosc,zestaw_nr,rola,ekran,kod_aplikacji,osoba,czas_wyboru_s,czas_zestawu_s,trudnosc_decyzji_1_5,otwarcia_profilu,klikniecia_pokaz_w_aplikacji,pytanie_na_rozmowe,zdarzenia",
  );
  expect(csv).toHaveLength(5);
  expect(csv[1]).toMatch(/^T01,,1,1,Apply,lista dzisiejsza,A1,Osoba 1,/);
  expect(csv[3]).toMatch(/^T01,,1,2,Build,lista z oznaczeniami,B3,Osoba 3,.*,2,0,1,/);
  expect(csv.join("\n")).not.toMatch(/continue|reject/);
});

test("E1 session asks before a reload discards it, but not on the setup screen", async ({
  page,
}) => {
  await choose(page, "Prowadzący");
  await page.getByRole("link", { name: "Sesja E1" }).click();
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.accept();
  });
  await page.getByLabel("Kod uczestnika (bez imienia i nazwiska)").fill("T02");
  await page.reload();
  expect(dialogs).toEqual([]);

  await page.getByLabel("Kod uczestnika (bez imienia i nazwiska)").fill("T02");
  await page.getByRole("button", { name: "Rozpocznij sesję" }).click();
  await expect(page.getByText("Zestaw 1 z 2")).toBeVisible();
  await page.reload();
  expect(dialogs).toEqual(["beforeunload"]);
  await expect(page.getByRole("button", { name: "Rozpocznij sesję" })).toBeVisible();
});
