import { expect, test } from "@playwright/test";

const landing = process.env.E2E_LANDING_URL ?? "http://127.0.0.1:3001";

test("LANDING-01 LANDING-03 LANDING-06 renders searchable content and real destinations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto(landing);
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Alloo — Moins de scroll. Plus de liens.");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /messages, groupes et appels/i,
  );
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Moins de scroll.");
  const html = await (await page.request.get(landing)).text();
  expect(html).toContain("Moins de scroll.");
  expect(html).toContain("application/ld+json");
  for (const link of await page
    .getByRole("link", { name: /Retrouver mon monde|Ouvrir Alloo|Faire un premier alloo/ })
    .all()) {
    await expect(link).toHaveAttribute(
      "href",
      `${new URL(process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000").origin}/app`,
    );
  }
  await page.getByRole("link", { name: "Confidentialité", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Vos échanges restent vos échanges.",
  );
  await page.goto(`${landing}/support`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Un coup de main ?");
  expect(errors).toEqual([]);
});

test("LANDING-04 LANDING-05 lets visitors explore the demo, FAQ and motion control", async ({
  page,
}) => {
  await page.goto(landing);
  await page.getByRole("tab", { name: /Camille/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("J’ai une bonne nouvelle à te raconter !");
  await page.getByRole("tab", { name: /Camille/ }).press("ArrowDown");
  await expect(page.getByRole("tab", { name: /Le prochain week-end/ })).toBeFocused();
  await expect(page.getByRole("tabpanel")).toContainText("Je m’occupe de la playlist.");
  await page.getByRole("button", { name: "Mettre les animations en pause" }).click();
  await expect(page.getByRole("button", { name: "Reprendre les animations" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByText("Mes messages sont-ils chiffrés de bout en bout ?", { exact: true }).click();
  await expect(page.locator("details[open]")).toContainText(
    "Non. Alloo ne propose pas de chiffrement de bout en bout.",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const scene = await page.locator(".messenger-demo").boundingBox();
  expect(scene).not.toBeNull();
  expect(scene?.x).toBeGreaterThanOrEqual(0);
  expect((scene?.x ?? 0) + (scene?.width ?? 0)).toBeLessThanOrEqual(390);
});

test("LANDING-02 LANDING-04 LANDING-05 stays usable on mobile and with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(landing);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mettre les animations en pause" })).toBeHidden();
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.getByRole("navigation", { name: "Navigation mobile" })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Navigation mobile" })
    .getByRole("link", { name: "Des questions ?" })
    .click();
  await expect(page.getByRole("navigation", { name: "Navigation mobile" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Un petit/ })).toBeInViewport();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});
