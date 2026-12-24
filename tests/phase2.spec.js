// Browser tests for sections 4 to 9, the review screen, the "what to bring"
// list and the closing screen. Made-up answers only.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const h = require("./helpers.js");
const w = require("./walk.js");
const ex = require("./examples.js");
const Budget = require("../site/js/budget.js");
const { rich, RICH_NOT_SURE, EVERYONE, EMPLOYED, BANK, STATEMENTS } = require("./households.js");

function watch(page) {
  const log = { console: [], errors: [] };
  page.on("console", (m) => log.console.push(m.type() + ": " + m.text()));
  page.on("pageerror", (e) => log.errors.push(e.message));
  return log;
}

async function noSideScroll(page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, "page should not scroll sideways").toBeLessThanOrEqual(0);
}

async function axe(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return r.violations.map((v) => v.id + ": " + v.nodes.length + " (" + v.nodes[0].target.join(" ") + ")");
}

async function smallTargets(page) {
  return page.locator("#view button:visible, #view label.sd-selectbase__label:visible, #view input:visible:not(.sd-visuallyhidden), .budget-toggle:visible")
    .evaluateAll((els) => els.map((e) => [e.className.toString().slice(0, 40), Math.round(e.getBoundingClientRect().height)]).filter((x) => x[1] < 44));
}

const notSureList = (page) => page.locator(".review-notsure li").allTextContents();
const bringList = (page) => page.locator(".bring-list li").allTextContents();
const cards = (page) => page.locator(".review-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-review")));
const cardText = (page, name) => page.locator(`[data-review="${name}"]`).innerText();

function totals(income, living, secured, unsecured, disposable, percent) {
  return {
    "Monthly take-home income": income, "Living expenses": living, "Secured debt payments": secured,
    "Unsecured debt payments": unsecured, "Disposable income": disposable, "Disposable income %": percent
  };
}

/** What the budget function says for the same answers, formatted like the page. */
function expected(data) {
  const b = Budget.calculate(data);
  const f = Budget.formatCents;
  return {
    rows: totals(f(b.income.totalCents), f(b.living.totalCents), f(b.secured.totalCents), f(b.unsecured.totalCents),
      f(b.disposableCents), b.disposablePercentText),
    status: b.status
  };
}

async function toReview(page, data, opts) {
  await h.start(page);
  await w.walk(page, data, opts);
  await expect(page.getByRole("heading", { name: "Review your answers" })).toBeVisible();
}

// ---------- Worked examples A to D, typed into the real form ----------
const INSURANCE = "A copy of each insurance policy: ";
const EXAMPLES = [
  { name: "A: couple with a mortgage", data: ex.exampleA,
    rows: totals("$8,300", "$3,735", "$2,785", "$190", "$1,590", "19.2%"), status: "Complete", notSure: [],
    bring: [...EVERYONE, ...EMPLOYED, INSURANCE + "Auto, Homeowners (main home), Life, Health or medical"],
    skipped: ["p_proptax", "p_ins_renters", "p_exp_activities"] },
  { name: "B: renter with no income", data: ex.exampleB,
    rows: totals("$0", "$420", "$950", "$0", "-$1,370", "N/A"), status: "Complete", notSure: [],
    bring: [...EVERYONE, INSURANCE + "Renters"],
    skipped: ["p_cards", "p_stores_balance", "p_kidcost_types", "p_home_details", "p_ins_home"] },
  { name: "C: retired owner with a rental and one unknown", data: ex.exampleC,
    rows: totals("$5,600", "$2,260", "$700", "$0", "$2,640", "47.1%"), status: "Estimate, incomplete",
    notSure: ["Utilities: Electric"], bring: [...EVERYONE, INSURANCE + "Homeowners (main home)"],
    skipped: ["p_mortgage", "p_cards_balance"] },
  { name: "D: unsure what the mortgage includes", data: ex.exampleD,
    rows: totals("$4,000", "$400", "$1,200", "$0", "$2,400", "60.0%"), status: "Estimate, incomplete",
    notSure: ["What does your payment include besides the loan?"],
    bring: [...EVERYONE, ...EMPLOYED, INSURANCE + "Homeowners (main home)"], skipped: ["p_proptax"] }
];

for (const e of EXAMPLES) {
  test("worked example " + e.name + ", entered in the real form, matches the unit test totals", async ({ page }) => {
    const log = watch(page);
    const seen = [];
    await toReview(page, e.data(), { each: (n) => seen.push(n) });
    const got = await w.reviewBudget(page);
    expect(got.rows).toEqual(e.rows);
    expect(got.status).toBe(e.status);
    expect(got).toEqual(expected(e.data())); // and the same as the budget function on the plain answers
    expect(await notSureList(page)).toEqual(e.notSure);
    if (!e.notSure.length) await expect(page.locator(".review-notsure")).toContainText("Nothing was marked Not sure.");
    for (const name of e.skipped) expect(seen, name + " should not be asked").not.toContain(name);
    // The result is never rated.
    await expect(page.locator(".bk-view")).not.toContainText(/deficit|healthy|shortfall|surplus|warning|good|poor/i);
    await h.next(page);
    await expect(page.getByRole("heading", { name: "What to bring" })).toBeVisible();
    expect(await bringList(page)).toEqual(e.bring);
    expect(log.errors).toEqual([]);
    expect(log.console).toEqual([]);
  });
}

// ---------- The whole form ----------
test("whole form start to finish with every kind of question: no sideways scroll, tap targets, accessibility, review, checklist, closing", async ({ page }) => {
  test.setTimeout(240000);
  const log = watch(page);
  const problems = {};
  const check = new Set(["p_accounts_types", "p_acct_checking", "p_acct_k401", "p_inv_stocks", "p_assets", "p_ins_types",
    "p_ins_life", "p_ins_auto", "p_cards", "p_debt_auto", "p_exp_utilities", "p_exp_support", "p_kidcost_types", "p_comments"]);
  const seen = [];
  await h.start(page);
  await w.walk(page, rich(), {
    each: async (name) => {
      seen.push(name);
      await noSideScroll(page);
      const small = await smallTargets(page);
      if (small.length) problems[name + " tap targets"] = small;
      if (check.has(name)) {
        const v = await axe(page);
        if (v.length) problems[name] = v;
      }
      if (name === "p_ins_types") {
        // Homeowners is offered to an owner, Renters is not.
        await expect(h.q(page, "ins_types").locator("label").filter({ hasText: "Homeowners (main home)" })).toHaveCount(1);
        await expect(h.q(page, "ins_types").locator("label").filter({ hasText: "Renters" })).toHaveCount(0);
        await expect(page.locator("#budgetName")).toHaveText("Budget so far");
        await expect(page.locator("#budget")).toBeVisible();
      }
    }
  });
  expect(seen).not.toContain("p_stores"); // store cards are paid in full
  expect(seen).toContain("p_stores_balance");

  // A filled-in lease shows no rate, balance or insured question; the loan beside it does.
  // (Checked on the review: the lease lists a payment only.)
  const auto = await cardText(page, "p_debt_auto");
  expect(auto).toMatch(/LOAN OR LEASE 1[\s\S]*Lease[\s\S]*\$310[\s\S]*LOAN OR LEASE 2/i);
  expect(auto.split(/LOAN OR LEASE 2/i)[0]).not.toContain("Unpaid balance");
  expect(auto.split(/LOAN OR LEASE 2/i)[1]).toContain("Unpaid balance");

  // Review screen.
  await expect(page.getByRole("heading", { name: "Review your answers" })).toBeFocused();
  await expect(page.locator("#budget")).toBeHidden(); // the totals are in the page now
  await noSideScroll(page);
  expect(await smallTargets(page)).toEqual([]);
  const v = await axe(page);
  if (v.length) problems.review = v;
  expect(await page.locator(".review-section-title").allTextContents()).toEqual(["About you", "Work and income",
    "Home and real estate", "Savings and retirement", "Investments and other assets", "Insurance", "Debts",
    "Monthly living expenses", "Anything else", "To go over when we meet", "Monthly budget"]);
  // Every screen that was answered has a card with an Edit button (optional screens left blank have none).
  const listed = await cards(page);
  const blank = ["p_emergency", "p_me_employer_contact"];
  expect(listed).toEqual(seen.filter((n) => !blank.includes(n)));
  await expect(page.locator(".review-card .review-edit")).toHaveCount(listed.length);
  expect(await notSureList(page)).toEqual(RICH_NOT_SURE);
  expect(await w.reviewBudget(page)).toEqual(expected(rich()));
  // Who owns it and Who is insured show the people by name.
  expect(await cardText(page, "p_acct_bonds")).toContain("Sam Sample");
  expect(await cardText(page, "p_inv_plan529")).toContain("Lee Sample");
  expect(await cardText(page, "p_ins_life")).toContain("Me, Spouse");
  expect(await cardText(page, "p_ins_life")).toContain("Lee Sample");
  expect(await cardText(page, "p_ins_health")).toContain("Whole family");
  expect(await cardText(page, "p_inv_stocks")).toContain("12.5");
  expect(await cardText(page, "p_comments")).toContain("Made-up note for testing.");
  // Birth dates stay masked until Show is pressed.
  const me = page.locator('[data-review="p_me"]');
  await expect(me).not.toContainText("03/15/1980");
  await expect(page.locator(".bk-view")).not.toContainText("01/01/2015");
  await me.getByRole("button", { name: "Show What is your date of birth?" }).click();
  await expect(me).toContainText("03/15/1980");
  await expect(page.locator('[data-review="p_spouse"]')).not.toContainText("04/02/1981"); // only the one asked for
  await me.getByRole("button", { name: "Hide What is your date of birth?" }).click();
  await expect(me).not.toContainText("03/15/1980");
  // No print, download, copy, email or submit.
  await expect(page.getByRole("button", { name: /submit|print|download|copy|email|send|save/i })).toHaveCount(0);
  await expect(page.locator("a[href^='mailto:'], a[download]")).toHaveCount(0);

  // What to bring.
  await expect(page.locator("#view .sd-navigation__next-btn")).toHaveText("Next");
  await h.next(page);
  await expect(page.getByRole("heading", { name: "What to bring" })).toBeFocused();
  expect(await bringList(page)).toEqual([...EVERYONE, ...EMPLOYED, BANK, STATEMENTS,
    "A copy of each insurance policy: Auto, Homeowners (main home), Life, Health or medical, Dental, Disability, Umbrella, Other"]);
  await noSideScroll(page);
  expect(await smallTargets(page)).toEqual([]);
  const v2 = await axe(page);
  if (v2.length) problems.bring = v2;
  await expect(page.locator("#budget")).toBeHidden();

  // Finish, never Submit.
  const finish = page.locator("#view .sd-navigation__complete-btn");
  await expect(finish).toHaveText("Finish");
  await finish.click();
  await expect(page.getByRole("heading", { name: "You've reached the end." })).toBeFocused();
  await expect(page.getByText("This is a preview, so nothing was saved or sent.")).toBeVisible();
  await expect(page.locator("#budget")).toBeHidden();
  await noSideScroll(page);
  const v3 = await axe(page);
  if (v3.length) problems.closing = v3;
  expect(problems).toEqual({});

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await h.onQuestion(page, "me_name");
  await expect(h.q(page, "me_name").locator("input")).toHaveValue("");
  await expect(page.locator("#budgetFigure")).toHaveText("$0");
  expect(log.errors).toEqual([]);
  expect(log.console).toEqual([]);
});

// ---------- Review: Edit and come back ----------
test("review Edit buttons land on the right screen and return without losing answers; paycheck premiums and deselected types leave the totals", async ({ page }) => {
  await toReview(page, ex.exampleA());
  const before = {};
  for (const name of await cards(page)) before[name] = await cardText(page, name);
  expect((await w.reviewBudget(page)).rows["Living expenses"]).toBe("$3,735");

  // Every Edit button lands on its own screen, and coming back changes nothing.
  for (const name of ["p_me", "p_mortgage", "p_ins_auto", "p_exp_utilities", "p_comments"].filter((n) => before[n])) {
    await w.edit(page, name);
    await expect(page.getByRole("button", { name: "Back to review" })).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    if (name === "p_mortgage") expect(await axe(page)).toEqual([]);
    await w.backToReview(page);
    await w.onScreen(page, "p_review");
    await expect(page.locator(`[data-review="${name}"] .review-edit`)).toBeFocused(); // focus returns to the button used
  }
  for (const name of Object.keys(before)) expect(await cardText(page, name), name).toBe(before[name]);
  expect(await w.reviewBudget(page)).toEqual(expected(ex.exampleA()));

  // A life premium taken from a paycheck is not counted.
  await w.edit(page, "p_ins_life");
  await expect(h.q(page, "ins_premium").locator("input")).toHaveValue("$60"); // the answer is still there
  await w.tick(page.locator("#view"), "ins_paycheck", "yes");
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  expect((await w.reviewBudget(page)).rows["Living expenses"]).toBe("$3,675");
  // Not sure: left out and listed.
  await w.edit(page, "p_ins_life");
  await w.tick(page.locator("#view"), "ins_paycheck", "ns");
  await w.backToReview(page);
  expect((await w.reviewBudget(page)).rows["Living expenses"]).toBe("$3,675");
  expect(await notSureList(page)).toEqual(["Your life insurance, Policy 1: Is it taken out of a paycheck or pension before you're paid?"]);
  expect((await w.reviewBudget(page)).status).toBe("Estimate, incomplete");

  // Deselecting a debt type removes its entries and its payment.
  expect((await w.reviewBudget(page)).rows["Unsecured debt payments"]).toBe("$190");
  await w.edit(page, "p_debt_types");
  await h.choose(page, "debt_types", "Store cards");
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  expect(await cards(page)).not.toContain("p_stores");
  expect(await cards(page)).not.toContain("p_stores_balance");
  expect((await w.reviewBudget(page)).rows["Unsecured debt payments"]).toBe("$150");
  // Cards paid in full add no payment.
  await w.edit(page, "p_cards_balance");
  await w.tick(page.locator("#view"), "cards_balance", "no");
  await w.backToReview(page);
  expect(await cards(page)).not.toContain("p_cards");
  expect((await w.reviewBudget(page)).rows["Unsecured debt payments"]).toBe("$0");
  // Deselecting a policy type.
  await w.edit(page, "p_ins_types");
  await h.choose(page, "ins_types", "Auto");
  await w.backToReview(page);
  expect(await cards(page)).not.toContain("p_ins_auto");
  expect((await w.reviewBudget(page)).rows["Living expenses"]).toBe("$3,525");
  // Other answers were not touched by any of this.
  for (const name of ["p_me", "p_mortgage", "p_exp_food", "p_debt_auto", "p_ins_home"]) expect(await cardText(page, name), name).toBe(before[name]);

  // A required answer cannot be skipped on the way back.
  await w.edit(page, "p_exp_food");
  await h.fill(page, "exp_groceries", "");
  await w.backToReview(page);
  await w.onScreen(page, "p_exp_food");
  await expect(h.q(page, "exp_groceries").locator('[role="alert"]')).toContainText("Enter an amount or choose Not sure");
  await h.fill(page, "exp_groceries", "900");
  // A newly selected type must be filled in before the review comes back.
  await w.backToReview(page);
  await w.edit(page, "p_accounts_types");
  await h.choose(page, "accounts_types", "Checking");
  await w.backToReview(page);
  await w.onScreen(page, "p_acct_checking");
  await w.answerScreen(page, { acct_checking: [{ acct_institution: "Sample Bank", acct_balance: 2500 }] });
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  expect(await cardText(page, "p_acct_checking")).toContain("$2,500");
  await h.next(page);
  expect(await bringList(page)).toContain("Bank statements (last 3 months)");
});

// ---------- Homeowners insurance, through the real form ----------
test("homeowners insurance is never counted twice for every mortgage_includes answer; Own to Rent removes it", async ({ page }) => {
  test.setTimeout(180000);
  const data = Object.assign(ex.exampleD(), { mortgage_includes: "both" });
  await toReview(page, data);
  const living = async () => (await w.reviewBudget(page)).rows["Living expenses"];
  const view = page.locator("#view");
  const taxes = { proptax_amount: 2400, proptax_freq: "yearly" };
  // Groceries 400. Home insurance 1,200 a year = 100 a month. Property taxes 2,400 a year = 200 a month.
  expect(await living()).toBe("$400"); // both are in the mortgage payment

  const change = async (answer, asksTaxes) => {
    await w.edit(page, "p_mortgage_includes");
    await w.tick(view, "mortgage_includes", answer);
    await w.backToReview(page);
    if (asksTaxes) {
      await w.onScreen(page, "p_proptax"); // newly required, so it is asked before the review
      await w.answerScreen(page, taxes);
      await w.backToReview(page);
    }
    await w.onScreen(page, "p_review");
  };
  await change("insurance", true);
  expect(await living()).toBe("$600"); // taxes only: the premium is already in the payment
  await change("taxes", false);
  expect(await living()).toBe("$500"); // premium only
  await change("neither", true);
  expect(await living()).toBe("$700"); // both, once each
  await change("ns", false);
  expect(await living()).toBe("$400");
  expect((await w.reviewBudget(page)).status).toBe("Estimate, incomplete");
  expect(await notSureList(page)).toEqual(["What does your payment include besides the loan?"]);

  // No mortgage: the premium and the taxes are both counted once.
  await w.edit(page, "p_mortgage_has");
  await w.tick(view, "mortgage_has", "no");
  await w.backToReview(page);
  await w.onScreen(page, "p_proptax");
  await w.answerScreen(page, taxes);
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  expect(await living()).toBe("$700");
  expect((await w.reviewBudget(page)).rows["Secured debt payments"]).toBe("$0");
  expect(await cardText(page, "p_ins_types")).toContain("Homeowners (main home)");

  // Own to Rent: Homeowners leaves the choices and its policy is cleared.
  await w.edit(page, "p_home_status");
  await w.tick(view, "home_status", "rent");
  await w.backToReview(page);
  await w.onScreen(page, "p_home_rent");
  await w.answerScreen(page, { home_rent: 950 });
  await w.backToReview(page);
  await w.onScreen(page, "p_ins_types"); // Homeowners was the only choice, so the question is asked again
  await expect(h.q(page, "ins_types").locator("label").filter({ hasText: "Homeowners" })).toHaveCount(0);
  await expect(h.q(page, "ins_types").locator("label").filter({ hasText: "Renters" })).toHaveCount(1);
  await expect(h.q(page, "ins_types").locator("input:checked")).toHaveCount(0);
  await h.choose(page, "ins_types", "Renters");
  await w.backToReview(page);
  await w.onScreen(page, "p_ins_renters");
  await w.answerScreen(page, { ins_renters: [{ ins_premium: 180, ins_freq: "yearly" }] });
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  expect(await cards(page)).not.toContain("p_ins_home");
  expect(await living()).toBe("$415"); // groceries 400 + renters 15; no homeowners premium, no property taxes
  expect((await w.reviewBudget(page)).rows["Secured debt payments"]).toBe("$950");
});

// ---------- Choices in the page ----------
test("None is exclusive in the page; Rent and Live with others offer Renters; family choices follow the answers", async ({ page }) => {
  const data = Object.assign(ex.exampleB(), { spouse_has: "yes", children_has: "yes", spouse_work: "none",
    children: [{ child_name: "Sam Sample", child_dob: "01012015" }] });
  await h.start(page);
  await w.walk(page, data, { until: "p_accounts_types" });
  const checked = (name) => h.q(page, name).locator("input:checked").evaluateAll((els) => els.map((e) => e.value));
  await h.choose(page, "accounts_types", "Checking");
  await h.choose(page, "accounts_types", "IRA");
  expect(await checked("accounts_types")).toEqual(["checking", "ira"]);
  await h.choose(page, "accounts_types", "None");
  expect(await checked("accounts_types")).toEqual(["none"]);
  await h.choose(page, "accounts_types", "IRA");
  expect(await checked("accounts_types")).toEqual(["ira"]);
  await h.next(page);
  await w.onScreen(page, "p_acct_ira");
  // IRA owners: no Joint.
  expect(await h.q(page, "acct_owner").locator("label").allInnerTexts()).toEqual(["Me", "Spouse", "Sam Sample"]);
  await h.back(page);
  await h.choose(page, "accounts_types", "IRA");
  await h.choose(page, "accounts_types", "Savings");
  await h.next(page);
  await w.onScreen(page, "p_acct_savings");
  expect(await h.q(page, "acct_owner").locator("label").allInnerTexts()).toEqual(["Me", "Spouse", "Joint", "Sam Sample"]);
  await w.walk(page, Object.assign(data, { accounts_types: undefined }), { until: "p_ins_types" });
  const offered = () => h.q(page, "ins_types").locator("label").allInnerTexts();
  expect(await offered()).toEqual(["Auto", "Renters", "Life", "Health or medical", "Dental", "Disability", "Umbrella", "Other", "None"]);
  await h.choose(page, "ins_types", "Life");
  await h.next(page);
  await w.onScreen(page, "p_ins_life");
  expect(await h.q(page, "ins_insured").locator("label").allInnerTexts()).toEqual(["Me", "Spouse", "Sam Sample", "Whole family"]);
});

// ---------- Keyboard only ----------
test("keyboard only: the whole form, review, Edit and Finish without a mouse", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "keyboard run is a desktop check");
  test.setTimeout(240000);
  const data = Object.assign(ex.exampleA(), {
    children: [{ child_name: "Sam Sample", child_dob: "01012015" }, { child_name: "Lee Sample", child_dob: "02022018" }],
    accounts_types: ["checking", "k401"],
    acct_checking: [{ acct_institution: "Sample Bank", acct_owner: "joint", acct_balance: 2500 }, { acct_balance_ns: ["ns"] }],
    acct_k401: [{ acct_match_has: "yes", acct_match: "4 percent" }],
    exp_water: undefined, exp_water_ns: ["ns"],
    comments: "Made-up note for testing."
  });
  data.ins_life[0] = Object.assign({}, data.ins_life[0], { ins_insured: ["me", "child_2"], ins_life_type: "permanent", ins_loan_has: "ns" });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Get started" })).toBeFocused();
  await page.keyboard.press("Enter");
  await w.walk(page, data, { keyboard: true });

  const review = page.getByRole("heading", { name: "Review your answers" });
  await expect(review).toBeFocused(); // focus moves to the new screen
  expect(await w.reviewBudget(page)).toEqual(expected(data));
  expect(await notSureList(page)).toEqual([
    "Your checking accounts, Account 2: Current balance",
    "Your life insurance, Policy 1: Are there any loans against the policy?",
    "Utilities: Water"
  ]);
  expect(await cardText(page, "p_ins_life")).toContain("Me, Lee Sample");

  // Show a birth date, Edit a screen, change it, and come back, all from the keyboard.
  const show = page.locator('[data-review="p_me"]').getByRole("button", { name: /^Show/ });
  await w.tabTo(page, show);
  await page.keyboard.press("Space");
  await expect(page.locator('[data-review="p_me"]')).toContainText("01/01/1980");
  const edit = page.locator('[data-review="p_exp_food"] .review-edit');
  await w.tabTo(page, edit, 300);
  await page.keyboard.press("Enter");
  await w.onScreen(page, "p_exp_food");
  const groceries = h.q(page, "exp_groceries").locator("input");
  await w.tabTo(page, groceries);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("1000");
  await w.tabTo(page, page.getByRole("button", { name: "Back to review" }));
  await page.keyboard.press("Enter");
  await w.onScreen(page, "p_review");
  await expect(edit).toBeFocused();
  expect((await w.reviewBudget(page)).rows["Living expenses"]).toBe("$3,785"); // 3,735 less water (now Not sure, 50) plus 100 more groceries

  await w.tabTo(page, page.locator("#view .sd-navigation__next-btn"), 400);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What to bring" })).toBeFocused();
  await w.tabTo(page, page.locator("#view .sd-navigation__complete-btn"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "You've reached the end." })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Start over" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeFocused();
});

test("reduced motion: the new screens do not animate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toReview(page, ex.exampleB());
  expect(await page.locator("#view .sd-page").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  const seconds = await page.locator(".review-edit").first().evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration));
  expect(seconds).toBeLessThan(0.01);
});
