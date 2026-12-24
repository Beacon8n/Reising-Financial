// Browser tests for sections 1 to 3 and the page as a whole. Sections 4 to 9
// and the final screens are in phase2.spec.js. Made-up answers only.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const h = require("./helpers.js");
const w = require("./walk.js");
const { rich } = require("./households.js");

const MADE_UP = ["Pat Sample", "Jo Sample", "Sam Sample", "1 Example Street", "Sampletown", "pat@example.com",
  "6165550100", "(616) 555-0100", "03/15/1980", "1980-03-15", "Acme Co", "85000", "5200", "5,200",
  "Sample Bank", "Sample Corp", "Sample painting", "Sample Card", "Made-up note", "Series EE", "2400", "2,400"];

/** Records everything that could show answers leaving the page. */
function watch(page) {
  const log = { requests: [], console: [], errors: [] };
  page.on("request", (r) => log.requests.push({ url: r.url(), method: r.method(), body: r.postData() }));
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

/**
 * Sections 1 to 3 as a couple who own a home with a mortgage, two
 * children and one rental. Returns after the last page is filled in.
 */
async function fullRun(page, each, alreadyOpen) {
  const step = async (name) => { await h.onQuestion(page, name); if (each) await each(name); };
  await h.start(page, alreadyOpen);
  await step("me_name");
  await h.fillAboutMe(page);
  await step("spouse_has");
  await h.choose(page, "spouse_has", "Yes");
  await step("spouse_name");
  await h.fill(page, "spouse_name", "Jo Sample");
  await h.fill(page, "spouse_dob", "04021981");
  await h.next(page);
  await step("children_has");
  await h.choose(page, "children_has", "Yes");
  await step("child_name");
  await h.fill(page, "child_name", "Sam Sample");
  await h.fill(page, "child_dob", "01012015");
  await h.next(page);

  await step("me_work");
  await h.choose(page, "me_work", "Employed");
  await step("me_employer");
  await h.fill(page, "me_employer", "Acme Co");
  await h.next(page);
  await step("me_employer_phone");
  await h.next(page);
  await step("me_salary");
  await h.fill(page, "me_salary", "85000");
  await h.next(page);
  await step("me_bonus_has");
  await h.choose(page, "me_bonus_has", "No");
  await step("me_takehome");
  await h.fill(page, "me_takehome", "5200");
  await h.next(page);
  await step("spouse_work");
  await h.choose(page, "spouse_work", "Self-employed");
  await step("spouse_business");
  await h.fill(page, "spouse_business", "Sample Studio, design");
  await h.next(page);
  await step("spouse_draw");
  await h.fill(page, "spouse_draw", "3100");
  await h.next(page);
  await step("income_types");
  await h.choose(page, "income_types", "Interest");
  await h.next(page);
  await step("income_interest_amount");
  await h.fill(page, "income_interest_amount", "40");
  await h.next(page);

  await step("home_status");
  await h.choose(page, "home_status", "Own");
  await step("home_value");
  await h.fill(page, "home_value", "350000");
  await h.next(page);
  await step("home_owner");
  await h.choose(page, "home_owner", "Joint");
  await step("home_hoa_has");
  await h.choose(page, "home_hoa_has", "Yes");
  await step("home_hoa");
  await h.fill(page, "home_hoa", "90");
  await h.next(page);
  await step("mortgage_has");
  await h.choose(page, "mortgage_has", "Yes");
  await step("mortgage_payment");
  await h.fill(page, "mortgage_payment", "2150");
  await h.notSure(page, "mortgage_balance");
  await h.next(page);
  await step("mortgage_includes");
  await h.choose(page, "mortgage_includes", "Home insurance");
  await step("homeloans_has");
  await h.choose(page, "homeloans_has", "Yes");
  await step("hl_type");
  await h.choose(page, "hl_type", "Home equity line");
  await h.fill(page, "hl_payment", "125");
  await h.fill(page, "hl_balance", "8000");
  await h.next(page);
  await step("proptax_amount");
  await h.fill(page, "proptax_amount", "1800");
  await h.choose(page, "proptax_freq", "Every 6 months");
  await h.next(page);
  await step("property_has");
  await h.choose(page, "property_has", "Yes");
  await step("prop_type");
  await h.choose(page, "prop_type", "Rental");
  await h.choose(page, "prop_owner", "Sam Sample");
  await h.fill(page, "prop_value", "180000");
  await h.choose(page, "prop_loan_has", "Yes");
  await h.fill(page, "prop_loan_payment", "700");
  await h.fill(page, "prop_loan_balance", "90000");
  await h.fill(page, "prop_costs", "350");
  await h.choose(page, "prop_rented", "Yes");
  await h.fill(page, "prop_rent", "1400");
}

test("the page opens blank on the welcome screen", async ({ page }) => {
  const log = watch(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await expect(page.getByText("Preview only. Please use made-up answers. Nothing you enter is saved or sent.")).toBeVisible();
  await expect(page.locator("#budget")).toBeHidden();
  await page.getByRole("button", { name: "Get started" }).click();
  await h.onQuestion(page, "me_name");
  const values = await page.locator("#view input").evaluateAll((els) => els.map((e) => e.value));
  expect(values.every((v) => v === "")).toBe(true);
  expect(log.errors).toEqual([]);
  expect(log.console).toEqual([]);
});

test("sections 1 to 3 with correct live budget, no sideways scroll", async ({ page }) => {
  const log = watch(page);
  await fullRun(page, () => noSideScroll(page));

  const b = await h.budget(page);
  // Income 5,200 + 3,100 + 40 interest + 1,400 rent = 9,740
  // Living: HOA 90 + taxes 1,800 / 6 = 300 + property costs 350 = 740
  // Secured: mortgage 2,150 + home equity 125 + rental loan 700 = 2,975
  expect(b.rows).toEqual({
    "Monthly take-home income": "$9,740",
    "Living expenses": "$740",
    "Secured debt payments": "$2,975",
    "Unsecured debt payments": "$0",
    "Disposable income": "$6,025",
    "Disposable income %": "61.9%"
  });
  expect(b.status).toBe("Complete"); // "Not sure" on a balance does not make the budget incomplete
  await expect(page.locator("#budgetName")).toHaveText("Budget so far");
  await expect(page.locator("#view .sd-navigation__complete-btn")).toHaveCount(0); // not the end any more
  await h.next(page);
  await h.onQuestion(page, "accounts_types");
  await expect(page.locator("#budget")).toBeVisible(); // the bar stays through sections 4 to 9
  await expect(page.locator("#budgetName")).toHaveText("Budget so far");
  await noSideScroll(page);

  expect(log.errors).toEqual([]);
  expect(log.console).toEqual([]);
});

test("nothing leaves the page: no requests, storage, cookies, URL or console output", async ({ page, context, baseURL }) => {
  const log = watch(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const origin = new URL(baseURL).origin;
  expect(log.requests.length).toBeGreaterThan(5);
  for (const r of log.requests) {
    expect(new URL(r.url).origin, r.url).toBe(origin);
    expect(r.method).toBe("GET");
  }
  const loaded = log.requests.length;
  const url = page.url();

  // Every screen of the form, the review, the checklist and the closing screen.
  await h.start(page, true);
  await w.walk(page, rich());
  await expect(page.getByRole("heading", { name: "Review your answers" })).toBeVisible();
  await page.getByRole("button", { name: /^Show What is your date of birth/ }).first().click();
  await w.edit(page, "p_comments");
  await w.backToReview(page);
  await w.onScreen(page, "p_review");
  await h.next(page);
  await expect(page.getByRole("heading", { name: "What to bring" })).toBeVisible();
  await page.locator("#view .sd-navigation__complete-btn").click();
  await expect(page.getByRole("heading", { name: "You've reached the end." })).toBeVisible();
  await page.waitForTimeout(500);

  expect(log.requests.slice(loaded).map((r) => r.url), "requests after the page's own files loaded").toEqual([]);
  expect(page.url()).toBe(url);
  expect(await context.cookies()).toEqual([]);
  const stored = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie,
    idb: (await indexedDB.databases()).map((d) => d.name),
    caches: await (window.caches ? caches.keys() : []),
    name: window.name, forms: [...document.forms].map((f) => f.getAttribute("action")).filter(Boolean),
    links: [...document.querySelectorAll("a[href^='mailto:'], a[download]")].length
  }));
  expect(stored).toEqual({ local: [], session: [], cookie: "", idb: [], caches: [], name: "", forms: [], links: 0 });
  expect(log.console).toEqual([]);
  expect(log.errors).toEqual([]);
  const everything = JSON.stringify(log.requests) + page.url();
  for (const answer of MADE_UP) expect(everything.includes(answer), answer).toBe(false);

  // Start over returns a blank form.
  await page.getByRole("button", { name: "Start over" }).click();
  await page.getByRole("button", { name: "Get started" }).click();
  await h.onQuestion(page, "me_name");
  await expect(h.q(page, "me_name").locator("input")).toHaveValue("");
  await expect(page.locator("#budgetFigure")).toHaveText("$0");
  expect(page.url()).toBe(url);

  // Refresh returns a blank form.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await h.onQuestion(page, "me_name");
  await expect(h.q(page, "me_name").locator("input")).toHaveValue("");
});

test("refresh in the middle of the form returns a blank form", async ({ page }) => {
  await h.start(page);
  await h.fillAboutMe(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(h.q(page, "me_name").locator("input")).toHaveValue("");
});

test("strict security policy is in place and nothing violates it", async ({ page }) => {
  const log = watch(page);
  const res = await page.goto("/");
  const header = res.headers()["content-security-policy"];
  const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  for (const csp of [header, meta]) {
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).not.toContain("unsafe");
  }
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
  await page.evaluate(() => { window.__csp = []; document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI)); });
  await h.start(page, true);
  await h.fillAboutMe(page);
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "Yes");
  await h.onQuestion(page, "child_name");
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(log.console).toEqual([]);
  // The policy really blocks sending: a fetch from the page fails.
  const blocked = await page.evaluate(() => fetch("/index.html").then(() => "sent", () => "blocked"));
  expect(blocked).toBe("blocked");
});

test("tapping an answer moves on; a required question is never skipped", async ({ page }) => {
  await h.start(page);
  // Typed screen: Next without the required fields stays and shows errors.
  await h.next(page);
  await expect(h.q(page, "me_name").locator('[role="alert"]')).toContainText("Response required");
  await h.onQuestion(page, "me_name");
  // Filling only some fields never jumps ahead.
  await h.fill(page, "me_name", "Pat Sample");
  await h.fill(page, "me_dob", "03151980");
  await page.waitForTimeout(700);
  await h.onQuestion(page, "me_name");
  await h.next(page);
  await h.onQuestion(page, "me_address_street");
  await h.fill(page, "me_address_street", "1 Example Street");
  await h.fill(page, "me_address_city", "Sampletown");
  await h.fill(page, "me_address_state", "MI");
  await h.fill(page, "me_address_zip", "49417");
  await page.waitForTimeout(700);
  await h.onQuestion(page, "me_address_street"); // all fields answered, still waits for Next
  await h.next(page);
  await h.onQuestion(page, "me_cell");
  await h.fill(page, "me_cell", "6165550100");
  await h.fill(page, "me_email", "not-an-email");
  await h.next(page);
  await expect(h.q(page, "me_email").locator('[role="alert"]')).toBeVisible();
  await h.fill(page, "me_email", "pat@example.com");
  await h.next(page);
  await h.onQuestion(page, "emergency_name");
  await h.next(page); // all optional
  await h.onQuestion(page, "spouse_has");

  // Single choice: Next without an answer stays put.
  await h.next(page);
  await expect(h.q(page, "spouse_has").locator('[role="alert"]')).toBeVisible();
  await h.onQuestion(page, "spouse_has");
  // A tap advances by itself.
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "No");
  await h.onQuestion(page, "me_work");
  await h.choose(page, "me_work", "Employed");
  await h.onQuestion(page, "me_employer");
  await h.next(page);
  await expect(h.q(page, "me_employer").locator('[role="alert"]')).toBeVisible();
  await h.fill(page, "me_employer", "Acme Co");
  await h.next(page);
  await h.onQuestion(page, "me_employer_phone");
  await h.next(page);
  await h.onQuestion(page, "me_salary");
  // Required amount: blank is refused, Not sure is accepted and moves on.
  await h.next(page);
  await expect(h.q(page, "me_salary").locator('[role="alert"]')).toContainText("Enter an amount or choose Not sure");
  await h.notSure(page, "me_salary");
  await h.onQuestion(page, "me_bonus_has");
});

test("Back never loses answers", async ({ page }) => {
  await h.start(page);
  await h.fillAboutMe(page);
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "Yes");
  await h.onQuestion(page, "child_name");
  await h.fill(page, "child_name", "Sam Sample");
  await h.fill(page, "child_dob", "01012015");
  await h.next(page);
  await h.onQuestion(page, "me_work");
  await h.choose(page, "me_work", "Employed");
  await h.onQuestion(page, "me_employer");
  await h.fill(page, "me_employer", "Acme Co");
  await h.next(page);
  await h.onQuestion(page, "me_employer_phone");
  await h.next(page);
  await h.onQuestion(page, "me_salary");
  await h.fill(page, "me_salary", "85000");
  await h.next(page);
  await h.onQuestion(page, "me_bonus_has");

  await h.back(page);
  await h.onQuestion(page, "me_salary");
  await expect(h.q(page, "me_salary").locator("input")).toHaveValue("$85,000");
  await h.back(page);
  await h.back(page);
  await h.onQuestion(page, "me_employer");
  await expect(h.q(page, "me_employer").locator("input")).toHaveValue("Acme Co");
  await h.back(page);
  await h.onQuestion(page, "me_work");
  await expect(h.q(page, "me_work").locator("input:checked")).toHaveCount(1);
  // Going back to a chosen answer does not bounce forward again.
  await page.waitForTimeout(700);
  await h.onQuestion(page, "me_work");
  await h.back(page);
  await h.onQuestion(page, "child_name");
  await expect(h.q(page, "child_name").locator("input")).toHaveValue("Sam Sample");
  await h.back(page);
  await h.back(page);
  await h.back(page);
  await h.back(page);
  await h.onQuestion(page, "me_cell");
  await expect(h.q(page, "me_cell").locator("input")).toHaveValue("(616) 555-0100");
  await h.back(page);
  await h.back(page);
  await expect(h.q(page, "me_name").locator("input")).toHaveValue("Pat Sample");
  // Forward again: still there.
  for (const name of ["me_address_street", "me_cell", "emergency_name", "spouse_has", "children_has", "child_name", "me_work", "me_employer", "me_employer_phone", "me_salary"]) {
    await h.next(page);
    await h.onQuestion(page, name);
  }
  await expect(h.q(page, "me_salary").locator("input")).toHaveValue("$85,000");
});

test("Not sure button: greys the amount, moves on, and typing turns it off", async ({ page }) => {
  await h.start(page);
  await h.fillAboutMe(page);
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "No");
  await h.onQuestion(page, "me_work");
  await h.choose(page, "me_work", "Self-employed");
  await h.onQuestion(page, "me_business");
  await h.fill(page, "me_business", "Sample Studio");
  await h.next(page);
  await h.onQuestion(page, "me_draw");
  await h.fill(page, "me_draw", "2500");
  await expect(page.locator("#budgetFigure")).toHaveText("$2,500");
  await h.notSure(page, "me_draw");
  await h.onQuestion(page, "income_types"); // moved on by itself
  const b = await h.budget(page);
  expect(b.rows["Monthly take-home income"]).toBe("$0");
  expect(b.status).toBe("Estimate, incomplete");
  expect(b.missing).toEqual(["Salary/Wages/Business Draw"]);

  await h.back(page);
  await h.onQuestion(page, "me_draw");
  const input = h.q(page, "me_draw").locator("input");
  await expect(input).toHaveValue("");
  await expect(h.q(page, "me_draw_ns").locator("input")).toBeChecked();
  const grey = await h.q(page, "me_draw").locator(".sd-formbox").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(grey).toBe("rgb(236, 238, 233)");
  await h.fill(page, "me_draw", "0");
  await expect(h.q(page, "me_draw_ns").locator("input")).not.toBeChecked();
  const b2 = await h.budget(page);
  expect(b2.status).toBe("Complete"); // a real 0 is accepted
  await h.next(page);
  await h.onQuestion(page, "income_types");
});

test("birth date is masked on screen with a Show button", async ({ page }) => {
  await h.start(page);
  await h.fill(page, "me_dob", "03151980");
  const input = h.q(page, "me_dob").locator("input");
  await expect(input).toHaveValue("03/15/1980");
  const security = () => input.evaluate((e) => getComputedStyle(e).webkitTextSecurity);
  expect(await security()).toBe("disc");
  const show = h.q(page, "me_dob").getByRole("button", { name: /Show/ });
  await expect(show).toHaveAttribute("aria-pressed", "false");
  await show.click();
  expect(await security()).toBe("none");
  await expect(h.q(page, "me_dob").getByRole("button", { name: /Hide/ })).toHaveAttribute("aria-pressed", "true");
  await h.q(page, "me_dob").getByRole("button", { name: /Hide/ }).click();
  expect(await security()).toBe("disc");
  // Survives the error redraw.
  await h.next(page);
  await expect(h.q(page, "me_dob").locator(".reveal")).toHaveCount(1);
  expect(await security()).toBe("disc");
  // A future date is refused.
  await h.fill(page, "me_name", "Pat Sample");
  await h.fill(page, "me_dob", "01012999");
  await h.next(page);
  await h.onQuestion(page, "me_name");
  await expect(page.locator('#view [data-name="me_address_street"]')).toHaveCount(0);
});

test("changing Own to Rent in the page removes the home screens and updates the budget", async ({ page }) => {
  await fullRun(page);
  let b = await h.budget(page);
  expect(b.rows["Secured debt payments"]).toBe("$2,975");
  // Walk back to the housing question.
  for (let i = 0; i < 20; i++) {
    if ((await h.currentNames(page)).includes("home_status")) break;
    await h.back(page);
    await page.waitForTimeout(150);
  }
  await h.onQuestion(page, "home_status");
  await h.choose(page, "home_status", "Rent");
  await h.onQuestion(page, "home_rent");
  await h.fill(page, "home_rent", "950");
  await h.next(page);
  await h.onQuestion(page, "property_has"); // every owner screen is gone
  b = await h.budget(page);
  // Rent 950 + rental loan 700; living is only the rental's 350.
  expect(b.rows["Secured debt payments"]).toBe("$1,650");
  expect(b.rows["Living expenses"]).toBe("$350");
  // Switch back: mortgage answers were cleared, not remembered.
  await h.back(page);
  await h.back(page);
  await h.onQuestion(page, "home_status");
  await h.choose(page, "home_status", "Own");
  await h.onQuestion(page, "home_value");
  await expect(h.q(page, "home_value").locator("input")).toHaveValue("");
});

/** Press Tab until the given element has focus (keyboard only). */
async function tabTo(page, locator) {
  for (let i = 0; i < 12; i++) {
    if (await locator.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(locator).toBeFocused();
}

test("keyboard only: the form can be worked without a mouse", async ({ page, isMobile }) => {
  test.skip(!!isMobile, "keyboard run is a desktop check");
  const nextBtn = page.locator("#view .sd-navigation__next-btn");
  await page.goto("/");
  await page.keyboard.press("Tab"); // skip link
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Get started" })).toBeFocused();
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "me_name");
  await expect(h.q(page, "me_name").locator("input")).toBeFocused(); // focus moves to the new question
  await page.keyboard.type("Pat Sample");
  await page.keyboard.press("Tab");
  await page.keyboard.type("03151980");
  await page.keyboard.press("Tab");
  await expect(h.q(page, "me_dob").locator(".reveal")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(h.q(page, "me_dob").locator(".reveal")).toHaveAttribute("aria-pressed", "true");
  await tabTo(page, nextBtn);
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "me_address_street");
  await expect(h.q(page, "me_address_street").locator("input")).toBeFocused();
  for (const v of ["1 Example Street", "Sampletown", "MI", "49417"]) {
    await page.keyboard.type(v);
    await page.keyboard.press("Tab");
  }
  await tabTo(page, nextBtn);
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "me_cell");
  await expect(h.q(page, "me_cell").locator("input")).toBeFocused();
  await page.keyboard.type("6165550100");
  await tabTo(page, h.q(page, "me_email").locator("input"));
  await page.keyboard.type("pat@example.com");
  await tabTo(page, nextBtn);
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "emergency_name");
  await expect(h.q(page, "emergency_name").locator("input")).toBeFocused();
  await tabTo(page, nextBtn);
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "spouse_has");

  // Single choice with the keyboard: arrows choose, Enter moves on.
  await expect(h.q(page, "spouse_has").locator("input").first()).toBeFocused();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown"); // "No"
  await page.waitForTimeout(700);
  await h.onQuestion(page, "spouse_has"); // choosing with the keyboard does not jump ahead
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "children_has");
  await page.keyboard.press("Space"); // "Yes"
  await page.keyboard.press("Enter");
  await h.onQuestion(page, "child_name");

  // Repeating set with the keyboard: fill, add another, remove it.
  await expect(h.q(page, "child_name").locator("input")).toBeFocused();
  await page.keyboard.type("Sam Sample");
  await page.keyboard.press("Tab");
  await page.keyboard.type("01012015");
  const add = page.getByRole("button", { name: "Add another child" });
  await add.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('#view [data-name="child_name"]')).toHaveCount(2);
  // Adding an entry moves focus into it. Let that settle, as a person would.
  await expect(h.q(page, "child_name", 1).locator("input")).toBeFocused();
  const remove = page.getByRole("button", { name: "Remove this child" }).nth(1);
  await tabTo(page, remove);
  await page.keyboard.press("Enter");
  // The confirmation dialog is announced and can be answered from the keyboard.
  const dialog = page.getByRole("alertdialog", { name: "Remove this child?" });
  await expect(dialog).toBeVisible();
  await tabTo(page, dialog.getByRole("button", { name: "OK" }));
  await page.keyboard.press("Enter");
  await expect(page.locator('#view [data-name="child_name"]')).toHaveCount(1);
  await expect(h.q(page, "child_name").locator("input")).toHaveValue("Sam Sample");

  // Budget bar opens and closes from the keyboard.
  await page.locator("#budgetToggle").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#budgetPanel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#budgetPanel")).toBeHidden();
  await expect(page.locator("#budgetToggle")).toBeFocused();
});

test("automated accessibility checks (WCAG 2.2 AA rules) on each kind of screen", async ({ page }) => {
  const problems = {};
  const check = async (label) => {
    await page.waitForTimeout(400);
    const v = await axe(page);
    if (v.length) problems[label] = v;
  };
  await page.goto("/");
  await check("welcome");
  await page.getByRole("button", { name: "Get started" }).click();
  await h.onQuestion(page, "me_name");
  await check("typed fields");
  await h.next(page);
  await check("typed fields with errors");
  await h.fillAboutMe(page);
  await check("single choice");
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "Yes");
  await h.onQuestion(page, "child_name");
  await check("repeating set");
  await h.fill(page, "child_name", "Sam Sample");
  await h.fill(page, "child_dob", "01012015");
  await h.next(page);
  await h.onQuestion(page, "me_work");
  await h.choose(page, "me_work", "Retired");
  await h.onQuestion(page, "income_types");
  await check("choose all that apply");
  await h.choose(page, "income_types", "Pension or retirement");
  await h.next(page);
  await h.onQuestion(page, "income_pension_amount");
  await check("amount with Not sure");
  await h.notSure(page, "income_pension_amount");
  await page.locator("#budgetToggle").click();
  await check("budget open");
  await page.locator("#budgetToggle").click();
  await h.next(page);
  await h.onQuestion(page, "home_status");
  await h.choose(page, "home_status", "Live with others");
  await h.onQuestion(page, "property_has");
  await h.choose(page, "property_has", "Yes");
  await h.onQuestion(page, "prop_type");
  await check("property set");
  expect(problems).toEqual({});
});

test("tap targets are at least 44 px tall", async ({ page }) => {
  await h.start(page);
  const small = async () => page.locator("#view button:visible, #view label.sd-selectbase__label:visible, #view input:visible:not(.sd-visuallyhidden), .budget-toggle:visible")
    .evaluateAll((els) => els.map((e) => [e.className.toString().slice(0, 40), Math.round(e.getBoundingClientRect().height)]).filter((x) => x[1] < 44));
  expect(await small()).toEqual([]);
  await h.fillAboutMe(page);
  expect(await small()).toEqual([]);
  await h.choose(page, "spouse_has", "No");
  await h.onQuestion(page, "children_has");
  await h.choose(page, "children_has", "Yes");
  await h.onQuestion(page, "child_name");
  expect(await small()).toEqual([]);
});

test("reduced motion is respected", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await h.start(page);
  const anim = await page.locator("#view .sd-page").evaluate((e) => getComputedStyle(e).animationName);
  expect(anim).toBe("none");
});
