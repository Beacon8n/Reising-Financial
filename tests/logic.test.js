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
  const text = JSON.stringify(form.json).toLowerCase();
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
