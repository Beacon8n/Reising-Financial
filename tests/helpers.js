// Shared browser-test helpers. Made-up answers only.
const BASE = process.env.BASE_URL || "http://localhost:4173";

function q(page, name, panelIndex) {
  const sel = `[data-name="${name}"]`;
  return panelIndex === undefined ? page.locator(sel).first() : page.locator(sel).nth(panelIndex);
}

async function start(page, alreadyOpen) {
  if (!alreadyOpen) await page.goto(BASE + "/");
  await page.getByRole("button", { name: "Get started" }).click();
  await page.locator("#view .sd-page").waitFor();
}

/** Type into a text question (works with input masks). */
async function fill(page, name, value, panelIndex) {
  const input = q(page, name, panelIndex).locator("input, textarea").first();
  await input.click();
  await input.press("ControlOrMeta+a");
  await input.press("Backspace");
  await input.pressSequentially(String(value));
  await input.press("Tab");
}

/** Tap a choice by its visible text. */
async function choose(page, name, text, panelIndex) {
  await q(page, name, panelIndex).locator("label").filter({ hasText: new RegExp("^\\s*" + text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$") }).first().click();
}

async function notSure(page, name, panelIndex) {
  await choose(page, name + "_ns", "Not sure", panelIndex);
}

async function next(page) {
  await page.locator("#view .sd-navigation__next-btn, #view .sd-navigation__complete-btn").first().click();
}

async function back(page) {
  await page.locator("#view .sd-navigation__prev-btn").click();
}

/** Wait until the given question is on screen. */
async function onQuestion(page, name) {
  await page.locator(`#view [data-name="${name}"]`).first().waitFor({ state: "visible", timeout: 5000 });
}

async function currentNames(page) {
  return page.locator("#view [data-name]").evaluateAll((els) => els.map((e) => e.getAttribute("data-name")));
}

/** Budget panel as { label: value } plus status and missing items. */
async function budget(page) {
  const toggle = page.locator("#budgetToggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  const rows = await page.locator("#budgetPanel .budget-row").evaluateAll((els) =>
    els.map((e) => [e.querySelector(".budget-row-label").textContent, e.querySelector(".budget-row-value").textContent]));
  const status = await page.locator("#budgetPanel .budget-status").allTextContents();
  const missing = await page.locator("#budgetPanel .budget-missing li").allTextContents();
  await toggle.click();
  return { rows: Object.fromEntries(rows), status: status[0] || "Complete", missing };
}

/** Section 1 with made-up answers, ending on the spouse question. */
async function fillAboutMe(page) {
  await fill(page, "me_name", "Pat Sample");
  await fill(page, "me_dob", "03151980");
  await next(page);
  await onQuestion(page, "me_address_street");
  await fill(page, "me_address_street", "1 Example Street");
  await fill(page, "me_address_city", "Sampletown");
  await fill(page, "me_address_state", "MI");
  await fill(page, "me_address_zip", "49417");
  await next(page);
  await onQuestion(page, "me_cell");
  await fill(page, "me_cell", "6165550100");
  await fill(page, "me_email", "pat@example.com");
  await next(page);
  await onQuestion(page, "emergency_name");
  await next(page);
  await onQuestion(page, "spouse_has");
}

module.exports = { BASE, q, start, fill, choose, notSure, next, back, onQuestion, currentNames, budget, fillAboutMe };
