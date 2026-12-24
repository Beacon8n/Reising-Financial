// Fills in the real form in the browser from a plain answers object (the same
// shape the budget function reads). Anything required that the answers do not
// mention gets a made-up default. Made-up answers only.
const { expect } = require("@playwright/test");
const FormKit = require("../site/js/form-kit.js");
const form = require("../site/clients/terrill/form.js");

const PAGES = Object.fromEntries(form.json.pages.map((p) => [p.name, p]));
const DEFAULTS = { date: "01011980", phone: "6165550100", email: "pat@example.com", zip: "49417", state: "MI",
  money: "1000", percent: "5", whole: "12", number: "3" };

const required = (el) => !!(el.isRequired || el.requiredIf);
const isAsked = (el) => el.kind !== "notsure" && el.kind !== "hidden-id" && el.type !== "html";

function currentPage(page) {
  return page.locator("#view").getAttribute("data-page");
}

/** Press Tab until the element has focus. Fails if the keyboard cannot reach it. */
async function tabTo(page, locator, max) {
  for (let i = 0; i < (max || 60); i++) {
    if (await locator.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(locator, "reachable with the Tab key").toBeFocused();
}

// Keyboard-only versions of tick and type: no mouse or touch at all.
async function keyTick(page, scope, name, value) {
  const box = scope.locator(`[data-name="${name}"]`).first();
  const target = box.locator(`input[value="${value}"]`);
  if ((await target.getAttribute("type")) === "checkbox") {
    await tabTo(page, target);
    await page.keyboard.press("Space");
    return;
  }
  // Radio group: Tab lands on the group, Space takes the first choice, arrows move.
  const values = await box.locator("input").evaluateAll((els) => els.map((e) => e.value));
  await tabTo(page, box.locator("input").first());
  await page.keyboard.press("Space");
  for (let i = 0; i < values.indexOf(value); i++) await page.keyboard.press("ArrowDown");
  await expect(target).toBeChecked();
}

async function keyType(page, scope, name, value) {
  const input = scope.locator(`[data-name="${name}"]`).first().locator("input, textarea").first();
  await tabTo(page, input);
  await page.keyboard.type(String(value));
  await page.keyboard.press("Tab");
}

let KEYS = null; // the page, while a keyboard-only walk is running

async function tick(scope, name, value) {
  if (KEYS) return keyTick(KEYS, scope, name, value);
  await scope.locator(`[data-name="${name}"] label:has(input[value="${value}"])`).first().click();
}

async function type(scope, name, value) {
  if (KEYS) return keyType(KEYS, scope, name, value);
  const input = scope.locator(`[data-name="${name}"]`).first().locator("input, textarea").first();
  await input.click();
  await input.press("ControlOrMeta+a");
  await input.press("Backspace");
  await input.pressSequentially(String(value));
  await input.press("Tab");
}

async function answer(page, scope, el, data) {
  if (!isAsked(el)) return;
  if (el.visibleIf) {
    // Let the form show or hide follow-up questions (they fade out briefly).
    await page.waitForTimeout(80);
    await expect(page.locator("#view .sd-row--leave")).toHaveCount(0);
  }
  const box = scope.locator(`[data-name="${el.name}"]`).first();
  if (!(await box.count())) return;
  const given = data[el.name];

  if (el.type === "paneldynamic") {
    const entries = Array.isArray(given) && given.length ? given : [{}];
    for (let i = 0; i < entries.length; i++) {
      if (i > 0) {
        const add = box.locator(".sd-paneldynamic__add-btn");
        if (KEYS) {
          await tabTo(page, add);
          await page.keyboard.press("Enter");
        } else {
          await add.click();
        }
      }
      const panel = box.locator(".sd-paneldynamic__panel-wrapper").nth(i);
      await panel.waitFor();
      for (const inner of el.templateElements) await answer(page, panel, inner, entries[i] || {});
    }
  } else if (el.type === "radiogroup") {
    let value = given;
    if (value === undefined && required(el)) {
      const offered = await box.locator("input").evaluateAll((els) => els.map((e) => e.value));
      value = offered.includes("no") ? "no" : offered[0];
    }
    if (value !== undefined) await tick(scope, el.name, value);
  } else if (el.type === "checkbox") {
    const values = given !== undefined ? given : required(el) ? [el.showNoneItem ? "none" : "me"] : [];
    for (const v of values) await tick(scope, el.name, v);
  } else {
    const ns = data[el.name + "_ns"];
    if (Array.isArray(ns) && ns.length) await tick(scope, el.name + "_ns", "ns");
    else if (given !== undefined && given !== null) await type(scope, el.name, given);
    else if (required(el)) await type(scope, el.name, DEFAULTS[el.kind] || "Sample");
  }
}

/** True when the screen moves on by itself once answered. */
function movesOnAlone(def, data) {
  const asked = def.elements.filter(isAsked);
  if (!def.solo || asked.length !== 1) return false;
  const el = asked[0];
  if (el.type === "radiogroup") return true;
  const ns = data[el.name + "_ns"];
  return el.type === "text" && Array.isArray(ns) && ns.length > 0;
}

/**
 * Answer every screen from the current one until `until` is on screen.
 * each(pageName) runs on every screen before it is answered.
 */
async function walk(page, data, opts) {
  opts = opts || {};
  const until = opts.until || "p_review";
  const view = page.locator("#view");
  for (let guard = 0; guard < 150; guard++) {
    const name = await currentPage(page);
    if (name === until) return;
    const def = PAGES[name];
    if (!def) throw new Error("Unknown screen " + name);
    await page.locator("#view .sd-page").waitFor();
    if (opts.each) await opts.each(name);
    KEYS = opts.keyboard ? page : null;
    try {
      for (const el of def.elements) await answer(page, view, el, data);
    } finally {
      KEYS = null;
    }
    const alone = movesOnAlone(def, data);
    if (opts.keyboard) {
      // A single choice made with the keyboard waits for Enter.
      if (alone && def.elements.filter(isAsked)[0].type === "radiogroup") await page.keyboard.press("Enter");
      else if (!alone) {
        await tabTo(page, page.locator("#view .sd-navigation__next-btn"));
        await page.keyboard.press("Enter");
      }
    } else if (!alone) {
      await page.locator("#view .sd-navigation__next-btn, #view .sd-navigation__complete-btn").first().click();
    }
    await expect(view, "should leave " + name).not.toHaveAttribute("data-page", name);
  }
  throw new Error("The form did not reach " + until);
}

/** Totals shown on the review screen as { label: value }, plus status. */
async function reviewBudget(page) {
  const rows = await page.locator(".review-budget .budget-row").evaluateAll((els) =>
    els.map((e) => [e.querySelector(".budget-row-label").textContent, e.querySelector(".budget-row-value").textContent]));
  const status = await page.locator(".review-budget .budget-status").allTextContents();
  return { rows: Object.fromEntries(rows), status: status[0] || "Complete" };
}

/** Answer only the screen that is showing, without moving on. */
async function answerScreen(page, data) {
  const def = PAGES[await currentPage(page)];
  for (const el of def.elements) await answer(page, page.locator("#view"), el, data);
}

async function edit(page, name) {
  await page.locator(`[data-review="${name}"] .review-edit`).click();
  await expect(page.locator("#view")).toHaveAttribute("data-page", name);
}

async function backToReview(page) {
  await page.getByRole("button", { name: "Back to review" }).click();
}

async function onScreen(page, name) {
  await expect(page.locator("#view")).toHaveAttribute("data-page", name);
}

module.exports = { walk, currentPage, reviewBudget, tick, type, tabTo, answerScreen, edit, backToReview, onScreen, PAGES };
