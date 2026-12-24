// If-then logic tests. Runs the real form definition with SurveyJS in Node
// (no browser). Made-up answers only.
const test = require("node:test");
const assert = require("node:assert/strict");
const Survey = require("survey-core");
const FormKit = require("../site/js/form-kit.js");
const FormLogic = require("../site/js/form-logic.js");
const Budget = require("../site/js/budget.js");
FormKit.register(Survey);
const form = require("../site/clients/terrill/form.js");

const NS = ["ns"];
function make() {
  const s = new Survey.Model(form.json);
  FormLogic.attach(s);
  return s;
}
const pd = (s, name) => s.getQuestionByName(name);
const inPanel = (s, name, i, q) => pd(s, name).panels[i].getQuestionByName(q);
const set = (s, values) => Object.entries(values).forEach(([k, v]) => s.setValue(k, v));
const dollars = (c) => c / 100;
const budget = (s) => Budget.calculate(s.data);
const choices = (question) => question.visibleChoices.map((c) => c.value);
const pageVisible = (s, name) => s.getPageByName(name).isVisible;

function owner(s) {
  set(s, {
    home_status: "own", home_value: 300000, home_hoa_has: "yes", home_hoa: 85,
    mortgage_has: "yes", mortgage_payment: 1500, mortgage_balance: 200000, mortgage_includes: "neither",
    homeloans_has: "yes", proptax_amount: 2400, proptax_freq: "yearly"
  });
  inPanel(s, "homeloans", 0, "hl_type").value = "heloc";
  inPanel(s, "homeloans", 0, "hl_payment").value = 120;
  inPanel(s, "homeloans", 0, "hl_balance").value = 9000;
}

test("the form opens blank", () => {
  const s = make();
  const d = s.data;
  for (const [k, v] of Object.entries(d)) {
    assert.ok(Array.isArray(v) && v.every((x) => Object.keys(x).length === 0), "unexpected starting value for " + k);
  }
});

test("question IDs are unique", () => {
  const s = make();
  const seen = new Set();
  for (const q of s.getAllQuestions(false, false, false)) {
    assert.ok(!seen.has(q.name), "duplicate ID " + q.name);
    seen.add(q.name);
  }
});

test("Own to Rent clears mortgage, home loan, property tax and HOA answers and updates totals", () => {
  const s = make();
  owner(s);
  let b = budget(s);
  assert.equal(dollars(b.secured.totalCents), 1620);
  assert.equal(dollars(b.living.totalCents), 285); // HOA 85 + taxes 200

  set(s, { home_status: "rent" });
  const d = s.data;
  for (const k of ["home_value", "home_hoa_has", "home_hoa", "mortgage_has", "mortgage_payment", "mortgage_balance",
    "mortgage_includes", "homeloans_has", "proptax_amount", "proptax_freq", "home_owner"]) {
    assert.equal(d[k], undefined, k + " should be cleared");
  }
  assert.ok(!d.homeloans || d.homeloans.every((x) => Object.keys(x).length === 0), "home loans cleared");
  set(s, { home_rent: 900 });
  b = budget(s);
  assert.equal(dollars(b.secured.totalCents), 900);
  assert.equal(b.living.totalCents, 0);

  // Going back to Own asks again from scratch.
  set(s, { home_status: "own" });
  assert.equal(s.data.home_rent, undefined);
  assert.equal(s.data.mortgage_has, undefined);
});

test("spouse Yes to No removes spouse answers, spouse income, and Spouse/Joint owner choices", () => {
  const s = make();
  set(s, {
    spouse_has: "yes", spouse_name: "Jo Sample", spouse_dob: "1981-04-02",
    me_work: "employed", me_takehome: 4000, spouse_work: "employed", spouse_employer: "Acme", spouse_salary: 50000,
    spouse_bonus_has: "no", spouse_takehome: 2500,
    home_status: "own", home_owner: "joint", property_has: "yes"
  });
  pd(s, "properties").addPanel();
  inPanel(s, "properties", 0, "prop_owner").value = "spouse";
  inPanel(s, "properties", 1, "prop_owner").value = "joint";
  inPanel(s, "properties", 1, "prop_type").value = "land";
  assert.deepEqual(choices(inPanel(s, "properties", 0, "prop_owner")), ["me", "spouse", "joint", "other"]);
  assert.equal(dollars(budget(s).income.totalCents), 6500);

  set(s, { spouse_has: "no" });
  const d = s.data;
  for (const k of Object.keys(d)) assert.ok(!k.startsWith("spouse_") || k === "spouse_has", k + " should be cleared");
  assert.equal(d.home_owner, undefined);
  assert.equal(dollars(budget(s).income.totalCents), 4000);
  for (const i of [0, 1]) {
    const q = inPanel(s, "properties", i, "prop_owner");
    assert.deepEqual(choices(q), ["me", "other"]);
    assert.equal(q.value, undefined, "invalid owner cleared");
    assert.equal(q.validate(false), false, "owner is asked again");
  }
  assert.equal(inPanel(s, "properties", 1, "prop_type").value, "land", "other answers kept");
  assert.equal(pageVisible(s, "p_spouse_work"), false);
  assert.equal(pageVisible(s, "p_home_owner"), false);
});

test("children: stable IDs, rename keeps links, removing one child or all children clears links", () => {
  const s = make();
  set(s, { children_has: "yes", property_has: "yes" });
  const kids = pd(s, "children");
  inPanel(s, "children", 0, "child_name").value = "Ann";
  kids.addPanel();
  inPanel(s, "children", 1, "child_name").value = "Bob";
  kids.addPanel();
  inPanel(s, "children", 2, "child_name").value = "Cy";
  const ids = s.data.children.map((c) => c.child_id);
  assert.equal(new Set(ids).size, 3);
  assert.ok(ids.every(Boolean));

  pd(s, "properties").addPanel();
  pd(s, "properties").addPanel();
  inPanel(s, "properties", 0, "prop_owner").value = ids[0];
  inPanel(s, "properties", 1, "prop_owner").value = ids[1];
  inPanel(s, "properties", 2, "prop_owner").value = ids[2];

  // Rename keeps the link and updates the label.
  inPanel(s, "children", 1, "child_name").value = "Robert";
  const q1 = inPanel(s, "properties", 1, "prop_owner");
  assert.equal(q1.value, ids[1]);
  assert.equal(q1.visibleChoices.find((c) => c.value === ids[1]).text, "Robert");

  // Remove the middle child: only that link is cleared, IDs do not shift.
  kids.removePanel(1);
  assert.deepEqual(s.data.children.map((c) => c.child_id), [ids[0], ids[2]]);
  assert.equal(inPanel(s, "properties", 0, "prop_owner").value, ids[0]);
  assert.equal(inPanel(s, "properties", 1, "prop_owner").value, undefined);
  assert.equal(inPanel(s, "properties", 2, "prop_owner").value, ids[2]);
  assert.deepEqual(choices(inPanel(s, "properties", 1, "prop_owner")), ["me", ids[0], ids[2], "other"]);

  // A new child never reuses an old ID.
  kids.addPanel();
  assert.ok(!ids.includes(s.data.children[2].child_id));

  // Children Yes to No.
  set(s, { children_has: "no" });
  assert.ok(!s.data.children || s.data.children.every((c) => !c.child_name && !c.child_id));
  for (const i of [0, 1, 2]) {
    assert.equal(inPanel(s, "properties", i, "prop_owner").value, undefined);
    assert.deepEqual(choices(inPanel(s, "properties", i, "prop_owner")), ["me", "other"]);
  }
});

test("repeating sets: add, edit and remove without mixing up data", () => {
  const s = make();
  set(s, { property_has: "yes" });
  const props = pd(s, "properties");
  props.addPanel();
  props.addPanel();
  ["rental", "land", "commercial"].forEach((t, i) => {
    inPanel(s, "properties", i, "prop_type").value = t;
    inPanel(s, "properties", i, "prop_costs").value = (i + 1) * 100;
    inPanel(s, "properties", i, "prop_rented").value = "no";
    inPanel(s, "properties", i, "prop_loan_has").value = "no";
  });
  inPanel(s, "properties", 1, "prop_costs").value = 250; // edit the middle one
  assert.deepEqual(s.data.properties.map((p) => [p.prop_type, p.prop_costs]), [["rental", 100], ["land", 250], ["commercial", 300]]);
  assert.equal(dollars(budget(s).living.totalCents), 650);

  props.removePanel(0);
  assert.deepEqual(s.data.properties.map((p) => [p.prop_type, p.prop_costs]), [["land", 250], ["commercial", 300]]);
  assert.equal(dollars(budget(s).living.totalCents), 550);

  // Answers hidden inside one entry are cleared for that entry only.
  inPanel(s, "properties", 0, "prop_loan_has").value = "yes";
  inPanel(s, "properties", 0, "prop_loan_payment").value = 400;
  inPanel(s, "properties", 1, "prop_loan_has").value = "yes";
  inPanel(s, "properties", 1, "prop_loan_payment").value = 500;
  inPanel(s, "properties", 0, "prop_loan_has").value = "no";
  assert.equal(s.data.properties[0].prop_loan_payment, undefined);
  assert.equal(s.data.properties[1].prop_loan_payment, 500);
  assert.equal(dollars(budget(s).secured.totalCents), 500);

  // Turning the whole set off removes every entry.
  set(s, { property_has: "no" });
  assert.ok(!s.data.properties || s.data.properties.every((p) => Object.keys(p).length === 0));
  assert.equal(budget(s).secured.totalCents, 0);
});

test("Not sure is its own state: never 0, satisfies a required amount, and typing turns it off", () => {
  const s = make();
  set(s, { me_work: "employed" });
  const take = s.getQuestionByName("me_takehome");
  assert.equal(take.validate(false), false, "blank required amount is not accepted");

  set(s, { me_takehome_ns: NS });
  assert.equal(take.validate(false), true, "Not sure is accepted");
  assert.equal(s.data.me_takehome, undefined);
  let b = budget(s);
  assert.equal(b.income.totalCents, 0);
  assert.equal(b.incomplete, true);

  set(s, { me_takehome: 0 });
  assert.equal(s.data.me_takehome_ns, undefined, "typing an amount turns Not sure off");
  assert.equal(take.validate(false), true, "0 is accepted");
  b = budget(s);
  assert.equal(b.incomplete, false);

  set(s, { me_takehome: 3000, me_takehome_ns: NS });
  assert.equal(s.data.me_takehome, undefined, "choosing Not sure clears the amount");

  // Same inside a repeating set.
  set(s, { property_has: "yes" });
  inPanel(s, "properties", 0, "prop_costs").value = 75;
  inPanel(s, "properties", 0, "prop_costs_ns").value = NS;
  assert.deepEqual(s.data.properties[0], { prop_costs_ns: NS });
  assert.equal(inPanel(s, "properties", 0, "prop_costs").validate(false), true);
});

test("property taxes are asked only when the mortgage payment does not include them", () => {
  const s = make();
  set(s, { home_status: "own", mortgage_has: "no" });
  assert.equal(pageVisible(s, "p_proptax"), true);
  set(s, { mortgage_has: "yes" });
  const want = { taxes: false, insurance: true, both: false, neither: true, ns: false };
  for (const [answer, shown] of Object.entries(want)) {
    set(s, { mortgage_includes: answer });
    assert.equal(pageVisible(s, "p_proptax"), shown, answer);
  }
  // An entered tax amount is dropped when the mortgage turns out to include it.
  set(s, { mortgage_includes: "neither", proptax_amount: 1200, proptax_freq: "yearly" });
  assert.equal(dollars(budget(s).living.totalCents), 100);
  set(s, { mortgage_includes: "both" });
  assert.equal(s.data.proptax_amount, undefined);
  assert.equal(s.data.proptax_freq, undefined);
  assert.equal(budget(s).living.totalCents, 0);
});

test("mortgage_includes = Not sure flags both property taxes and home insurance", () => {
  const s = make();
  set(s, { home_status: "own", mortgage_has: "yes", mortgage_payment: 1200, mortgage_includes: "ns" });
  const b = budget(s);
  assert.deepEqual(b.missing.map((m) => m.label), ["Property taxes", "Home insurance"]);
  assert.equal(b.status, "Estimate, incomplete");
});

test("frequency is asked only after an amount is entered, and 0 counts as entered", () => {
  const s = make();
  set(s, { home_status: "own", mortgage_has: "no" });
  const freq = s.getQuestionByName("proptax_freq");
  assert.equal(freq.isVisible, false);
  set(s, { proptax_amount: 0 });
  assert.equal(freq.isVisible, true);
  set(s, { proptax_freq: "quarterly", proptax_amount_ns: NS });
  assert.equal(freq.isVisible, false);
  assert.equal(s.data.proptax_freq, undefined);
});

test("income: None is exclusive, and deselecting a type removes its amount", () => {
  const s = make();
  const types = s.getQuestionByName("income_types");
  types.value = ["ss", "pension"];
  set(s, { income_ss_amount: 1800, income_pension_amount: 900 });
  assert.equal(dollars(budget(s).income.totalCents), 2700);
  types.value = ["ss"];
  assert.equal(s.data.income_pension_amount, undefined);
  assert.equal(dollars(budget(s).income.totalCents), 1800);

  types.clickItemHandler(types.noneItem, true);
  assert.deepEqual(s.data.income_types, ["none"]);
  assert.equal(s.data.income_ss_amount, undefined);
  assert.equal(pageVisible(s, "p_income_amounts"), false);
  assert.equal(budget(s).income.totalCents, 0);

  types.clickItemHandler(types.choices[0], true);
  assert.deepEqual(s.data.income_types, ["ss"], "picking a type removes None");
});

test("work status shows only the matching questions and clears the rest", () => {
  const s = make();
  set(s, { me_work: "employed", me_employer: "Acme", me_salary: 60000, me_bonus_has: "yes", me_bonus: 2000, me_takehome: 3900 });
  assert.equal(pageVisible(s, "p_me_bonus"), true);
  assert.equal(pageVisible(s, "p_me_draw"), false);
  set(s, { me_work: "self" });
  for (const k of ["me_employer", "me_salary", "me_bonus_has", "me_bonus", "me_takehome"]) assert.equal(s.data[k], undefined, k);
  assert.equal(pageVisible(s, "p_me_draw"), true);
  assert.equal(pageVisible(s, "p_me_salary"), false);
  set(s, { me_draw: 3000 });
  assert.equal(dollars(budget(s).income.totalCents), 3000);
  set(s, { me_work: "retired" });
  assert.equal(s.data.me_draw, undefined);
  assert.equal(budget(s).income.totalCents, 0);
});

test("no Social Security, account, card, parent, or risk questions exist", () => {
  const s = make();
  // The only mentions allowed are the two labels that tell people NOT to enter a number.
  const text = JSON.stringify(form.json).toLowerCase()
    .replaceAll("card name (no card number)", "").replaceAll("lender or description (no account number)", "");
  for (const banned of ["social security number", "ssn", "account number", "card number", "risk tolerance", "mother", "father", "in-law"]) {
    assert.ok(!text.includes(banned), banned);
  }
  assert.ok(s.getAllQuestions().length > 0);
});

test("auto-advance settings", () => {
  assert.equal(form.json.autoAdvanceEnabled, true);
  assert.equal(form.json.autoAdvanceAllowComplete, false);
  assert.equal(form.json.clearInvisibleValues, "onHiddenContainer");
  assert.equal(form.json.completeText, "Finish");
});

// ---------- Phase 2: sections 4 to 9, review, what to bring ----------
const Review = require("../site/js/review.js");
const MULTIS = ["income_types", "accounts_types", "invest_types", "ins_types", "debt_types", "kidcost_types", "service_types"];
const emptySet = (s, name) => !s.data[name] || s.data[name].every((x) => Object.keys(x).length === 0);
const fillIn = (s, name, i, values) => Object.entries(values).forEach(([k, v]) => { inPanel(s, name, i, k).value = v; });
const visibleIn = (s, name, i) => pd(s, name).panels[i].questions.filter((q) => q.isVisible && q.kind !== "notsure").map((q) => q.name);

function family(s) {
  set(s, { spouse_has: "yes", children_has: "yes" });
  inPanel(s, "children", 0, "child_name").value = "Ann";
  pd(s, "children").addPanel();
  inPanel(s, "children", 1, "child_name").value = "Bob";
  return s.data.children.map((c) => c.child_id);
}

// Every repeating set added in Phase 2 that asks who owns it or who is insured.
const OWNER_SETS = [
  ["accounts_types", "checking", "acct_checking", "acct_owner"], ["accounts_types", "savings", "acct_savings", "acct_owner"],
  ["accounts_types", "bonds", "acct_bonds", "acct_owner"], ["accounts_types", "annuity", "acct_annuity", "acct_owner"],
  ["accounts_types", "ira", "acct_ira", "acct_owner"], ["accounts_types", "k401", "acct_k401", "acct_owner"],
  ["accounts_types", "profit", "acct_profit", "acct_owner"],
  ["invest_types", "stocks", "inv_stocks", "inv_owner"], ["invest_types", "funds", "inv_funds", "inv_owner"],
  ["invest_types", "plan529", "inv_plan529", "inv_owner"], ["invest_types", "other", "inv_other", "inv_owner"],
  [null, null, "assets", "asset_owner"]
];
const INSURED_SETS = ["life", "health", "dental", "disability", "umbrella", "other"];

function openAllSets(s) {
  set(s, {
    accounts_types: ["checking", "savings", "bonds", "annuity", "ira", "k401", "profit"],
    invest_types: ["stocks", "funds", "plan529", "other"], assets_has: "yes",
    ins_types: ["auto", "life", "health", "dental", "disability", "umbrella", "other"]
  });
}

test("None is exclusive in every choose-all-that-apply question", () => {
  const s = make();
  set(s, { children_has: "yes", home_status: "own" });
  const found = s.getAllQuestions(false, false, false).filter((q) => q.getType() === "checkbox" && q.kind !== "notsure").map((q) => q.name);
  assert.deepEqual(found.sort(), MULTIS.slice().sort(), "every choose-all question is covered");
  for (const name of MULTIS) {
    const q = s.getQuestionByName(name);
    q.clickItemHandler(q.choices[0], true);
    q.clickItemHandler(q.choices[1], true);
    assert.equal(q.value.length, 2, name);
    q.clickItemHandler(q.noneItem, true);
    assert.deepEqual(s.data[name], ["none"], name + ": None clears the others");
    q.clickItemHandler(q.choices[1], true);
    assert.deepEqual(s.data[name], [q.choices[1].value], name + ": a choice clears None");
  }
});

test("deselecting an account, investment, policy or debt type removes its entries and updates totals", () => {
  const s = make();
  set(s, { accounts_types: ["checking", "ira"], invest_types: ["stocks", "funds"], ins_types: ["auto", "umbrella"], debt_types: ["student", "auto", "cards"], cards_balance: "yes" });
  fillIn(s, "acct_checking", 0, { acct_institution: "Sample Bank", acct_balance: 500 });
  fillIn(s, "acct_ira", 0, { acct_institution: "Sample Trust", acct_balance: 900 });
  fillIn(s, "inv_stocks", 0, { inv_name: "Sample Corp", inv_value: 100 });
  fillIn(s, "ins_auto", 0, { ins_company: "Sample Mutual", ins_premium: 600, ins_freq: "semiannual" });
  fillIn(s, "ins_umbrella", 0, { ins_company: "Sample Mutual", ins_premium: 240, ins_freq: "yearly" });
  fillIn(s, "debt_student", 0, { debt_name: "Sample Loans", debt_payment: 210, debt_balance: 9000 });
  fillIn(s, "debt_auto", 0, { debt_name: "Sample Auto", debt_autotype: "loan", debt_payment: 425, debt_balance: 8000 });
  fillIn(s, "cards", 0, { card_name: "Sample Card", card_payment: 150, card_balance: 2000 });
  let b = budget(s);
  assert.equal(dollars(b.living.totalCents), 120);
  assert.equal(dollars(b.secured.totalCents), 635);
  assert.equal(dollars(b.unsecured.totalCents), 150);

  set(s, { accounts_types: ["checking"], invest_types: ["funds"], ins_types: ["umbrella"], debt_types: ["auto"] });
  for (const name of ["acct_ira", "inv_stocks", "ins_auto", "debt_student", "cards"]) assert.ok(emptySet(s, name), name + " removed");
  assert.equal(s.data.cards_balance, undefined);
  assert.equal(s.data.acct_checking[0].acct_balance, 500, "other entries kept");
  for (const name of ["p_acct_ira", "p_inv_stocks", "p_ins_auto", "p_debt_student", "p_cards_balance", "p_cards"]) assert.equal(pageVisible(s, name), false, name);
  b = budget(s);
  assert.equal(dollars(b.living.totalCents), 20);
  assert.equal(dollars(b.secured.totalCents), 425);
  assert.equal(b.unsecured.totalCents, 0);

  // Selecting the type again starts from a blank entry.
  set(s, { ins_types: ["umbrella", "auto"] });
  assert.equal(inPanel(s, "ins_auto", 0, "ins_premium").value, undefined);
});

test("Own to Rent removes Homeowners from the insurance choices and clears its policies; Rent offers Renters", () => {
  const s = make();
  const types = s.getQuestionByName("ins_types");
  set(s, { home_status: "own", mortgage_has: "no" });
  assert.ok(choices(types).includes("home") && !choices(types).includes("renters"));
  set(s, { ins_types: ["home", "auto"] });
  fillIn(s, "ins_home", 0, { ins_company: "Sample Mutual", ins_premium: 1200, ins_freq: "yearly" });
  fillIn(s, "ins_auto", 0, { ins_company: "Sample Mutual", ins_premium: 600, ins_freq: "yearly" });
  assert.equal(dollars(budget(s).living.totalCents), 150);

  set(s, { home_status: "rent" });
  assert.ok(!choices(types).includes("home") && choices(types).includes("renters"));
  assert.deepEqual(s.data.ins_types, ["auto"]);
  assert.ok(emptySet(s, "ins_home"));
  assert.equal(pageVisible(s, "p_ins_home"), false);
  assert.equal(dollars(budget(s).living.totalCents), 50);
  assert.equal(choices(types)[choices(types).length - 1], "none");

  set(s, { home_status: "with_others" });
  assert.ok(choices(types).includes("renters") && !choices(types).includes("home"));
  set(s, { home_status: "own_lot" });
  assert.ok(choices(types).includes("home") && !choices(types).includes("renters"));

  // Homeowners as the only choice: the question is asked again, and None still works.
  set(s, { ins_types: ["home"] });
  set(s, { home_status: "rent" });
  assert.equal(s.data.ins_types, undefined);
  assert.equal(types.validate(false), false);
  types.clickItemHandler(types.noneItem, true);
  assert.deepEqual(s.data.ins_types, ["none"]);
  set(s, { home_status: "own" });
  assert.deepEqual(s.data.ins_types, ["none"], "None is kept when the choices change");
});

test("homeowners insurance is never counted twice, for every mortgage_includes answer, through the real form", () => {
  const want = { taxes: 100, insurance: 0, both: 0, neither: 100, ns: 0 };
  for (const [answer, premium] of Object.entries(want)) {
    const s = make();
    set(s, { home_status: "own", mortgage_has: "yes", mortgage_payment: 1500, mortgage_balance: 100000, mortgage_includes: answer, ins_types: ["home"] });
    fillIn(s, "ins_home", 0, { ins_company: "Sample Mutual", ins_premium: 1200, ins_freq: "yearly" });
    const b = budget(s);
    assert.equal(dollars(b.living.totalCents), premium, answer);
    assert.equal(dollars(b.secured.totalCents), 1500, answer);
    assert.equal(b.incomplete, answer === "ns", answer);
  }
  const s = make();
  set(s, { home_status: "own", mortgage_has: "no", ins_types: ["home"] });
  fillIn(s, "ins_home", 0, { ins_company: "Sample Mutual", ins_premium: 1200, ins_freq: "yearly" });
  assert.equal(dollars(budget(s).living.totalCents), 100, "no mortgage");
});

test("paycheck premiums are never counted, through the real form", () => {
  const s = make();
  set(s, { ins_types: ["life", "health", "dental", "disability", "auto"] });
  for (const t of ["life", "health", "dental", "disability"]) {
    fillIn(s, "ins_" + t, 0, { ins_company: "Sample Mutual", ins_insured: ["me"], ins_premium: 100, ins_freq: "monthly", ins_paycheck: "yes" });
  }
  assert.equal(pd(s, "ins_auto").panels[0].getQuestionByName("ins_paycheck"), null, "auto is not asked about paychecks");
  assert.equal(pd(s, "ins_auto").panels[0].getQuestionByName("ins_insured"), null, "auto is not asked who is insured");
  assert.equal(budget(s).living.totalCents, 0);
  inPanel(s, "ins_dental", 0, "ins_paycheck").value = "no";
  assert.equal(dollars(budget(s).living.totalCents), 100);
  inPanel(s, "ins_life", 0, "ins_paycheck").value = "ns";
  const b = budget(s);
  assert.equal(dollars(b.living.totalCents), 100);
  assert.deepEqual(b.missing.map((m) => m.label), ["Life insurance premium"]);
});

test("frequency is asked once a premium is entered; permanent life opens cash value and loans", () => {
  const s = make();
  set(s, { ins_types: ["life"] });
  assert.ok(!visibleIn(s, "ins_life", 0).includes("ins_freq"));
  fillIn(s, "ins_life", 0, { ins_premium: 0 });
  assert.ok(visibleIn(s, "ins_life", 0).includes("ins_freq"));
  assert.ok(!visibleIn(s, "ins_life", 0).includes("ins_cash_value"));
  fillIn(s, "ins_life", 0, { ins_life_type: "permanent", ins_cash_value: 5000, ins_loan_has: "yes", ins_loan: 700 });
  assert.equal(s.data.ins_life[0].ins_loan, 700);
  fillIn(s, "ins_life", 0, { ins_loan_has: "no" });
  assert.equal(s.data.ins_life[0].ins_loan, undefined);
  fillIn(s, "ins_life", 0, { ins_loan_has: "yes", ins_loan: 700, ins_life_type: "term" });
  for (const k of ["ins_cash_value", "ins_loan_has", "ins_loan"]) assert.equal(s.data.ins_life[0][k], undefined, k);
});

test("IRA, 401(k) and profit sharing owners have no Joint choice; other sets do", () => {
  const s = make();
  const ids = family(s);
  openAllSets(s);
  for (const [, type, setName, ownerName] of OWNER_SETS) {
    const want = ["ira", "k401", "profit"].includes(type) ? ["me", "spouse", ...ids] : ["me", "spouse", "joint", ...ids];
    assert.deepEqual(choices(inPanel(s, setName, 0, ownerName)), want, setName);
  }
  for (const t of INSURED_SETS) {
    assert.deepEqual(choices(inPanel(s, "ins_" + t, 0, "ins_insured")), ["me", "spouse", ...ids, "family"], t);
  }
});

test("spouse Yes to No and removing a child clear owner and Who is insured answers in every new set; a rename keeps the links", () => {
  const s = make();
  const ids = family(s);
  openAllSets(s);
  for (const [, , setName, ownerName] of OWNER_SETS) {
    pd(s, setName).addPanel();
    pd(s, setName).addPanel();
    inPanel(s, setName, 0, ownerName).value = "spouse";
    inPanel(s, setName, 1, ownerName).value = ids[0];
    inPanel(s, setName, 2, ownerName).value = ids[1];
  }
  for (const t of INSURED_SETS) {
    pd(s, "ins_" + t).addPanel();
    inPanel(s, "ins_" + t, 0, "ins_insured").value = ["me", "spouse", ids[0], ids[1]];
    inPanel(s, "ins_" + t, 1, "ins_insured").value = ["spouse"];
  }

  // Rename: links stay, labels follow.
  inPanel(s, "children", 1, "child_name").value = "Robert";
  for (const [, , setName, ownerName] of OWNER_SETS) {
    const q = inPanel(s, setName, 2, ownerName);
    assert.equal(q.value, ids[1], setName);
    assert.equal(q.visibleChoices.find((c) => c.value === ids[1]).text, "Robert", setName);
  }
  for (const t of INSURED_SETS) {
    const q = inPanel(s, "ins_" + t, 0, "ins_insured");
    assert.deepEqual(Array.from(q.value), ["me", "spouse", ids[0], ids[1]], t);
    assert.equal(q.visibleChoices.find((c) => c.value === ids[1]).text, "Robert", t);
  }

  // Spouse Yes to No.
  set(s, { spouse_has: "no" });
  for (const [, , setName, ownerName] of OWNER_SETS) {
    assert.equal(inPanel(s, setName, 0, ownerName).value, undefined, setName + " spouse owner cleared");
    assert.equal(inPanel(s, setName, 0, ownerName).validate(false), false, setName + " is asked again");
    assert.equal(inPanel(s, setName, 1, ownerName).value, ids[0], setName + " child owner kept");
  }
  for (const t of INSURED_SETS) {
    assert.deepEqual(Array.from(inPanel(s, "ins_" + t, 0, "ins_insured").value), ["me", ids[0], ids[1]], t);
    const only = inPanel(s, "ins_" + t, 1, "ins_insured");
    assert.ok(only.isEmpty(), t + " emptied");
    assert.equal(only.validate(false), false, t + " is asked again");
  }

  // Remove the first child.
  pd(s, "children").removePanel(0);
  for (const [, , setName, ownerName] of OWNER_SETS) {
    assert.equal(inPanel(s, setName, 1, ownerName).value, undefined, setName + " removed child cleared");
    assert.equal(inPanel(s, setName, 2, ownerName).value, ids[1], setName + " other child kept");
  }
  for (const t of INSURED_SETS) {
    assert.deepEqual(Array.from(inPanel(s, "ins_" + t, 0, "ins_insured").value), ["me", ids[1]], t);
  }

  // Children Yes to No.
  set(s, { children_has: "no" });
  for (const [, , setName, ownerName] of OWNER_SETS) assert.equal(inPanel(s, setName, 2, ownerName).value, undefined, setName);
  for (const t of INSURED_SETS) {
    assert.deepEqual(Array.from(inPanel(s, "ins_" + t, 0, "ins_insured").value), ["me"], t);
    assert.deepEqual(choices(inPanel(s, "ins_" + t, 0, "ins_insured")), ["me", "family"], t);
  }
});

test("cards paid in full add no payment; a lease hides rate, balance and insured", () => {
  const s = make();
  set(s, { debt_types: ["cards", "stores", "auto", "taxes"], cards_balance: "yes", stores_balance: "yes" });
  fillIn(s, "cards", 0, { card_name: "Sample Card", card_payment: 150, card_balance: 2000 });
  fillIn(s, "stores", 0, { card_name: "Sample Store", card_payment: 40, card_balance: 300 });
  assert.equal(dollars(budget(s).unsecured.totalCents), 190);
  set(s, { cards_balance: "no" });
  assert.ok(emptySet(s, "cards"));
  assert.equal(pageVisible(s, "p_cards"), false);
  assert.equal(dollars(budget(s).unsecured.totalCents), 40);

  fillIn(s, "debt_auto", 0, { debt_name: "Sample Auto", debt_autotype: "loan", debt_payment: 400, debt_rate: 6, debt_balance: 9000, debt_insured: "no" });
  assert.deepEqual(visibleIn(s, "debt_auto", 0), ["debt_name", "debt_autotype", "debt_payment", "debt_rate", "debt_months", "debt_balance", "debt_insured"]);
  fillIn(s, "debt_auto", 0, { debt_autotype: "lease" });
  assert.deepEqual(visibleIn(s, "debt_auto", 0), ["debt_name", "debt_autotype", "debt_payment", "debt_months"]);
  assert.deepEqual(s.data.debt_auto[0], { debt_name: "Sample Auto", debt_autotype: "lease", debt_payment: 400 });
  assert.equal(dollars(budget(s).secured.totalCents), 400);
  assert.ok(!visibleIn(s, "debt_taxes", 0).includes("debt_insured"), "past due taxes are not asked about insurance");
  assert.ok(visibleIn(s, "debt_taxes", 0).includes("debt_balance"));
});

test("living expenses: gated amounts appear only when chosen and are cleared when not", () => {
  const s = make();
  set(s, { children_has: "no" });
  assert.equal(pageVisible(s, "p_kidcost_types"), false);
  set(s, { children_has: "yes", kidcost_types: ["childcare", "activities"], exp_childcare: 900, exp_activities: 100,
    vehicle_has: "yes", exp_vehicle: 300, tuition_has: "yes", exp_tuition: 50, support_has: "yes", exp_support: 200,
    service_types: ["security", "property", "memberships"], exp_security: 30, exp_property_services: 60, exp_memberships: 40 });
  assert.equal(dollars(budget(s).living.totalCents), 1680);
  set(s, { kidcost_types: ["childcare"], vehicle_has: "no", tuition_has: "no", support_has: "no", service_types: ["memberships"] });
  for (const k of ["exp_activities", "exp_vehicle", "exp_tuition", "exp_support", "exp_security", "exp_property_services"]) assert.equal(s.data[k], undefined, k);
  assert.equal(dollars(budget(s).living.totalCents), 940);
  set(s, { children_has: "no" });
  assert.equal(s.data.exp_childcare, undefined);
  assert.equal(s.data.kidcost_types, undefined);
  assert.equal(dollars(budget(s).living.totalCents), 40);
});

test("review: lists answered sections, masks birth dates, and collects every Not sure", () => {
  const s = make();
  set(s, { me_name: "Pat Sample", me_dob: "1980-03-15", spouse_has: "no", children_has: "no", me_work: "employed",
    me_employer: "Acme Co", me_salary_ns: NS, me_bonus_has: "no", me_takehome: 4000,
    home_status: "own", home_value: 200000, mortgage_has: "yes", mortgage_payment: 1200, mortgage_balance_ns: NS, mortgage_includes: "ns",
    accounts_types: ["k401"], ins_types: ["life"], debt_types: ["cards"], cards_balance: "yes", exp_electric_ns: NS, exp_groceries: 400,
    comments: "Made-up note." });
  fillIn(s, "acct_k401", 0, { acct_institution: "Sample Trust", acct_owner: "me", acct_balance_ns: NS, acct_match_has: "ns" });
  fillIn(s, "ins_life", 0, { ins_company: "Sample Mutual", ins_insured: ["me"], ins_premium: 60, ins_freq: "monthly", ins_paycheck: "ns", ins_life_type: "ns" });
  fillIn(s, "cards", 0, { card_name: "Sample Card", card_payment: 100, card_rate_ns: NS, card_balance: 900, card_insured: "ns" });
  const r = Review.build(s);
  assert.deepEqual(r.sections.map((x) => x.title), ["About you", "Work and income", "Home and real estate",
    "Savings and retirement", "Insurance", "Debts", "Monthly living expenses", "Anything else"]);
  assert.deepEqual(r.notSure, [
    "Base salary per year, before taxes",
    "Your mortgage: Unpaid balance",
    "What does your payment include besides the loan?",
    "Your 401(k) accounts, 401(k) 1: Current balance",
    "Your 401(k) accounts, 401(k) 1: Does the employer match?",
    "Your life insurance, Policy 1: Is it taken out of a paycheck or pension before you're paid?",
    "Your life insurance, Policy 1: Term or permanent?",
    "Your credit cards with a balance, Card 1: Interest rate",
    "Your credit cards with a balance, Card 1: Is the balance insured?",
    "Utilities: Electric"
  ]);
  // Every budget "missing" item comes from one of those answers.
  assert.ok(budget(s).missing.length > 0 && budget(s).missing.length <= r.notSure.length);
  const me = r.sections[0].pages[0];
  assert.equal(me.name, "p_me");
  assert.deepEqual(me.rows.map((x) => [x.label, x.value, x.masked]), [
    ["What is your full name?", "Pat Sample", false], ["What is your date of birth?", "03/15/1980", true]]);
  const all = r.sections.flatMap((x) => x.pages);
  const k401 = all.find((p) => p.name === "p_acct_k401");
  assert.deepEqual(k401.groups[0].rows.map((x) => [x.label, x.value]), [["Bank or company", "Sample Trust"], ["Who owns it?", "Me"],
    ["Current balance", "Not sure"], ["Does the employer match?", "Not sure"]]);
  assert.equal(all.find((p) => p.name === "p_mortgage").rows[0].value, "$1,200");
  assert.equal(all.find((p) => p.name === "p_ins_types").rows[0].value, "Life");
  assert.ok(!all.some((p) => p.name === "p_spouse" || p.name === "p_review"), "hidden and final screens are not listed");
  // No stale answers: removing the type removes it from the review and the list.
  set(s, { accounts_types: ["none"] });
  const r2 = Review.build(s);
  assert.ok(!r2.sections.flatMap((x) => x.pages).some((p) => p.name === "p_acct_k401"));
  assert.ok(!r2.notSure.some((x) => x.includes("401(k)")));
});

test("what to bring is built from the answers, for three households", () => {
  const everyone = ["Tax returns (last 3 years)", "Social Security statement", "Wills and trust documents, if you have them"];
  // 1. Retired renter with nothing else.
  let s = make();
  set(s, { spouse_has: "no", me_work: "retired", home_status: "rent", accounts_types: ["none"], invest_types: ["none"], ins_types: ["none"] });
  assert.deepEqual(Review.bring(s), everyone);
  // 2. Employed, checking only, auto and renters insurance.
  s = make();
  set(s, { spouse_has: "no", me_work: "employed", home_status: "rent", accounts_types: ["checking"], invest_types: ["none"], ins_types: ["auto", "renters"] });
  assert.deepEqual(Review.bring(s), everyone.concat(["Paycheck stubs", "Company benefit booklet", "Bank statements (last 3 months)",
    "A copy of each insurance policy: Auto, Renters"]));
  // 3. Self-employed with an employed spouse, an IRA and mutual funds, homeowner.
  s = make();
  set(s, { spouse_has: "yes", me_work: "self", spouse_work: "employed", home_status: "own", accounts_types: ["ira"], invest_types: ["funds"], ins_types: ["home", "life"] });
  assert.deepEqual(Review.bring(s), everyone.concat(["Paycheck stubs", "Company benefit booklet",
    "Most recent statements and prospectus for your other accounts and investments",
    "A copy of each insurance policy: Homeowners (main home), Life"]));
  // The spouse's job stops counting when there is no spouse.
  set(s, { spouse_has: "no" });
  assert.ok(!Review.bring(s).includes("Paycheck stubs"));
  // Investments alone are enough for statements.
  set(s, { accounts_types: ["savings"], invest_types: ["stocks"] });
  assert.ok(Review.bring(s).includes("Bank statements (last 3 months)"));
  assert.ok(Review.bring(s).includes("Most recent statements and prospectus for your other accounts and investments"));
});

test("worked examples A to D give the same totals when set through the form definition", () => {
  const ex = require("./examples.js");
  for (const name of ["exampleA", "exampleB", "exampleC", "exampleD"]) {
    const data = ex[name]();
    const s = make();
    const sets = {};
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v) && v.length && typeof v[0] === "object") sets[k] = v;
      else if (v !== undefined) s.setValue(k, v);
    }
    for (const [k, entries] of Object.entries(sets)) {
      entries.forEach((entry, i) => {
        if (i > 0) pd(s, k).addPanel();
        fillIn(s, k, i, entry);
      });
    }
    const want = Budget.calculate(data);
    const got = budget(s);
    for (const key of ["income", "living", "secured", "unsecured"]) assert.equal(got[key].totalCents, want[key].totalCents, name + " " + key);
    assert.equal(got.disposableCents, want.disposableCents, name);
    assert.equal(got.status, want.status, name);
  }
});

test("final screens and wording", () => {
  const names = form.json.pages.map((p) => p.name);
  assert.deepEqual(names.slice(-3), ["p_comments", "p_review", "p_bring"]);
  assert.ok(!JSON.stringify(form.json).toLowerCase().includes("submit"));
  assert.equal(form.phase, 2);
});
