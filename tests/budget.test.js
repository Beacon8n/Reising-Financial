// Unit tests for the budget function. Made-up numbers only.
const test = require("node:test");
const assert = require("node:assert/strict");
const Budget = require("../site/js/budget.js");

const NS = ["ns"];
const dollars = (cents) => cents / 100;

function summary(r) {
  return {
    income: dollars(r.income.totalCents),
    living: dollars(r.living.totalCents),
    secured: dollars(r.secured.totalCents),
    unsecured: dollars(r.unsecured.totalCents),
    disposable: dollars(r.disposableCents),
    percent: r.disposablePercentText,
    status: r.status
  };
}
const line = (grp, key) => {
  const l = grp.lines.find((x) => x.key === key);
  return l ? dollars(l.cents) : undefined;
};
const missingLabels = (r) => r.missing.map((m) => m.label);

// Every section 8 expense answered 0 unless overridden.
function expenses(over) {
  const base = {};
  for (const id of ["groceries", "dining", "electric", "heating", "water", "trash", "phone", "internet",
    "clothing", "personal", "laundry", "household", "prescriptions", "donations"]) base["exp_" + id] = 0;
  return Object.assign(base, {
    vehicle_has: "no", tuition_has: "no", support_has: "no", service_types: ["none"]
  }, over);
}

const exampleA = () => Object.assign({
  spouse_has: "yes", children_has: "yes",
  me_work: "employed", me_takehome: 5200, me_salary: 90000,
  spouse_work: "employed", spouse_takehome: 3100,
  income_types: ["none"],
  home_status: "own", home_hoa_has: "no",
  mortgage_has: "yes", mortgage_payment: 2150, mortgage_includes: "both", homeloans_has: "no",
  property_has: "no",
  ins_types: ["auto", "home", "life", "health"],
  ins_home: [{ ins_premium: 1800, ins_freq: "yearly" }],
  ins_health: [{ ins_premium: 400, ins_freq: "monthly", ins_paycheck: "yes" }],
  ins_auto: [{ ins_premium: 900, ins_freq: "semiannual" }],
  ins_life: [{ ins_premium: 60, ins_freq: "monthly", ins_paycheck: "no" }],
  debt_types: ["cards", "stores", "auto", "student"],
  cards_balance: "yes", cards: [{ card_payment: 150 }],
  stores_balance: "yes", stores: [{ card_payment: 40 }],
  debt_auto: [{ debt_autotype: "loan", debt_payment: 425 }],
  debt_student: [{ debt_payment: 210 }]
}, expenses({
  exp_groceries: 900, exp_dining: 300, exp_electric: 140, exp_heating: 110, exp_water: 50, exp_trash: 25,
  exp_phone: 160, exp_internet: 90, exp_clothing: 100, exp_personal: 80, exp_household: 120,
  exp_prescriptions: 30, exp_donations: 200, vehicle_has: "yes", exp_vehicle: 320,
  kidcost_types: ["childcare"], exp_childcare: 900
}));

test("Example A: couple with a mortgage", () => {
  const r = Budget.calculate(exampleA());
  assert.deepEqual(summary(r), {
    income: 8300, living: 3735, secured: 2785, unsecured: 190,
    disposable: 1590, percent: "19.2%", status: "Complete"
  });
  assert.equal(line(r.living, "ins_auto_line"), 150);
  assert.equal(line(r.living, "ins_life_line"), 60);
  assert.equal(line(r.living, "ins_home_line"), undefined);
  assert.equal(line(r.living, "ins_health_line"), undefined);
  assert.equal(line(r.unsecured, "credit_cards"), 150);
  assert.equal(line(r.unsecured, "store_cards"), 40);
});

const exampleB = () => Object.assign({
  spouse_has: "no", children_has: "no", me_work: "none", income_types: ["none"],
  home_status: "rent", home_rent: 950, property_has: "no",
  ins_types: ["renters"], ins_renters: [{ ins_premium: 180, ins_freq: "yearly" }],
  debt_types: ["cards"], cards_balance: "no"
}, expenses({ exp_groceries: 300, exp_electric: 60, exp_phone: 45 }));

test("Example B: renter with no income", () => {
  const r = Budget.calculate(exampleB());
  assert.deepEqual(summary(r), {
    income: 0, living: 420, secured: 950, unsecured: 0,
    disposable: -1370, percent: "N/A", status: "Complete"
  });
  assert.equal(r.disposablePercent, null);
});

const exampleC = () => Object.assign({
  spouse_has: "no", children_has: "no", me_work: "retired",
  income_types: ["ss", "pension"], income_ss_amount: 2400, income_pension_amount: 1800,
  home_status: "own", home_hoa_has: "no", mortgage_has: "no",
  proptax_amount: 3600, proptax_freq: "yearly",
  property_has: "yes",
  properties: [{
    prop_type: "rental", prop_loan_has: "yes", prop_loan_payment: 700,
    prop_costs: 350, prop_rented: "yes", prop_rent: 1400
  }],
  ins_types: ["home"], ins_home: [{ ins_premium: 1500, ins_freq: "yearly" }],
  debt_types: ["none"]
}, expenses({
  exp_groceries: 500, exp_dining: 150, exp_heating: 120, exp_water: 40, exp_trash: 20, exp_phone: 90,
  exp_internet: 80, exp_clothing: 50, exp_personal: 40, exp_household: 60, exp_prescriptions: 75,
  exp_donations: 100, vehicle_has: "yes", exp_vehicle: 160,
  exp_electric: undefined, exp_electric_ns: NS
}));

test("Example C: retired owner with a rental and one unknown", () => {
  const r = Budget.calculate(exampleC());
  assert.deepEqual(summary(r), {
    income: 5600, living: 2260, secured: 700, unsecured: 0,
    disposable: 2640, percent: "47.1%", status: "Estimate, incomplete"
  });
  assert.deepEqual(missingLabels(r), ["Electric Bill"]);
  assert.equal(line(r.living, "proptax"), 300);
  assert.equal(line(r.living, "ins_home_line"), 125);
  assert.equal(line(r.living, "prop_costs"), 350);
  assert.equal(line(r.income, "rent_income"), 1400);
  assert.equal(line(r.secured, "other_loans"), 700);
});

const exampleD = () => Object.assign({
  spouse_has: "no", children_has: "no", me_work: "employed", me_takehome: 4000,
  income_types: ["none"],
  home_status: "own", home_hoa_has: "no",
  mortgage_has: "yes", mortgage_payment: 1200, mortgage_includes: "ns", homeloans_has: "no",
  property_has: "no",
  ins_types: ["home"], ins_home: [{ ins_premium: 1200, ins_freq: "yearly" }],
  debt_types: ["none"]
}, expenses({ exp_groceries: 400 }));

test("Example D: unsure what the mortgage includes", () => {
  const r = Budget.calculate(exampleD());
  assert.deepEqual(summary(r), {
    income: 4000, living: 400, secured: 1200, unsecured: 0,
    disposable: 2400, percent: "60.0%", status: "Estimate, incomplete"
  });
  assert.deepEqual(missingLabels(r), ["Property taxes", "Home insurance"]);
});

test("frequency conversions, rounded half up to the cent", () => {
  assert.equal(Budget.toMonthlyCents(10000, "monthly"), 10000);
  assert.equal(Budget.toMonthlyCents(10000, "quarterly"), 3333); // 33.333
  assert.equal(Budget.toMonthlyCents(20000, "quarterly"), 6667); // 66.666
  assert.equal(Budget.toMonthlyCents(90000, "semiannual"), 15000);
  assert.equal(Budget.toMonthlyCents(100, "semiannual"), 17); // 16.666
  assert.equal(Budget.toMonthlyCents(360000, "yearly"), 30000);
  assert.equal(Budget.toMonthlyCents(18, "yearly"), 2); // 1.5 cents rounds up
  assert.equal(Budget.toMonthlyCents(6, "yearly"), 1); // 0.5 cents rounds up
  assert.equal(Budget.toMonthlyCents(5, "yearly"), 0);
  assert.equal(Budget.toMonthlyCents(3, "semiannual"), 1); // 0.5 cents rounds up
});

test("each converted amount is rounded before adding", () => {
  // Two yearly premiums of $100.06: 833.83 cents each -> 834 + 834 = 1668.
  const r = Budget.calculate({
    ins_types: ["auto"],
    ins_auto: [{ ins_premium: 100.06, ins_freq: "yearly" }, { ins_premium: 100.06, ins_freq: "yearly" }]
  });
  assert.equal(r.living.totalCents, 1668);
});

test("homeowners insurance for every mortgage_includes answer", () => {
  const cases = {
    taxes: { counted: true, incomplete: false },
    insurance: { counted: false, incomplete: false },
    both: { counted: false, incomplete: false },
    neither: { counted: true, incomplete: false },
    ns: { counted: false, incomplete: true }
  };
  for (const [includes, want] of Object.entries(cases)) {
    const d = exampleD();
    d.mortgage_includes = includes;
    const r = Budget.calculate(d);
    assert.equal(line(r.living, "ins_home_line"), want.counted ? 100 : undefined, includes);
    assert.equal(r.incomplete, want.incomplete, includes);
    // The premium can never appear twice.
    assert.ok(r.living.totalCents <= 40000 + 10000, includes);
  }
  // No mortgage: counted once.
  const d = exampleD();
  d.mortgage_has = "no";
  delete d.mortgage_includes;
  assert.equal(line(Budget.calculate(d).living, "ins_home_line"), 100);
});

test("property taxes are counted only when the mortgage does not include them", () => {
  for (const [includes, counted] of [["taxes", false], ["both", false], ["insurance", true], ["neither", true], ["ns", false]]) {
    const d = exampleD();
    d.mortgage_includes = includes;
    d.proptax_amount = 1200;
    d.proptax_freq = "quarterly";
    assert.equal(line(Budget.calculate(d).living, "proptax"), counted ? 400 : undefined, includes);
  }
});

test("paycheck premiums are never counted; Not sure is left out and flagged", () => {
  for (const type of ["life", "health", "dental", "disability"]) {
    const base = { ins_types: [type] };
    const yes = Budget.calculate({ ...base, ["ins_" + type]: [{ ins_premium: 250, ins_freq: "monthly", ins_paycheck: "yes" }] });
    assert.equal(yes.living.totalCents, 0, type);
    assert.equal(yes.incomplete, false, type);

    const no = Budget.calculate({ ...base, ["ins_" + type]: [{ ins_premium: 250, ins_freq: "monthly", ins_paycheck: "no" }] });
    assert.equal(no.living.totalCents, 25000, type);

    const ns = Budget.calculate({ ...base, ["ins_" + type]: [{ ins_premium: 250, ins_freq: "monthly", ins_paycheck: "ns" }] });
    assert.equal(ns.living.totalCents, 0, type);
    assert.equal(ns.incomplete, true, type);
    assert.equal(ns.missing.length, 1, type);
  }
});

test("insurance types map to the right budget lines", () => {
  const types = ["auto", "renters", "life", "health", "dental", "disability", "umbrella", "other"];
  const d = { home_status: "rent", ins_types: types };
  for (const t of types) d["ins_" + t] = [{ ins_premium: 10, ins_freq: "monthly", ins_paycheck: "no" }];
  const r = Budget.calculate(d);
  assert.equal(line(r.living, "ins_auto_line"), 10);
  assert.equal(line(r.living, "ins_home_line"), 10);
  assert.equal(line(r.living, "ins_health_line"), 20);
  assert.equal(line(r.living, "ins_life_line"), 20);
  assert.equal(line(r.living, "ins_other_line"), 20);
});

test("Not sure is never 0; a real 0 is accepted and complete", () => {
  const zero = Budget.calculate({ exp_groceries: 0, exp_electric: 0 });
  assert.equal(zero.incomplete, false);
  assert.equal(zero.living.totalCents, 0);
  assert.equal(line(zero.living, "exp_electric"), 0);

  const ns = Budget.calculate({ exp_groceries: 0, exp_electric_ns: NS });
  assert.equal(ns.incomplete, true);
  assert.equal(line(ns.living, "exp_electric"), undefined);
  assert.deepEqual(missingLabels(ns), ["Electric Bill"]);
});

test("Not sure on a non-budget question does not mark the budget incomplete", () => {
  const r = Budget.calculate({
    home_status: "own", mortgage_has: "yes", mortgage_payment: 1000, mortgage_includes: "both",
    mortgage_balance_ns: NS, mortgage_rate_ns: NS, home_value_ns: NS, me_work: "employed",
    me_takehome: 3000, me_salary_ns: NS
  });
  assert.equal(r.incomplete, false);
  assert.equal(r.secured.totalCents, 100000);
});

test("debt mapping follows Luke's worksheet", () => {
  const r = Budget.calculate({
    home_status: "own_lot", home_lot_lease: 300,
    mortgage_has: "yes", mortgage_payment: 1000, mortgage_includes: "both",
    homeloans_has: "yes", homeloans: [{ hl_payment: 100 }, { hl_payment: 50 }],
    property_has: "yes", properties: [{ prop_loan_has: "yes", prop_loan_payment: 70, prop_costs: 0, prop_rented: "no" }],
    debt_types: ["cards", "stores", "auto", "student", "recreation", "taxes", "personal", "other"],
    cards_balance: "yes", cards: [{ card_payment: 11 }, { card_payment: 12 }],
    stores_balance: "yes", stores: [{ card_payment: 13 }],
    debt_auto: [{ debt_payment: 21 }], debt_student: [{ debt_payment: 22 }],
    debt_recreation: [{ debt_payment: 23 }], debt_taxes: [{ debt_payment: 24 }],
    debt_personal: [{ debt_payment: 25 }], debt_other: [{ debt_payment: 26 }]
  });
  assert.equal(line(r.secured, "land_lease"), 300);
  assert.equal(line(r.secured, "mortgage_1"), 1000);
  assert.equal(line(r.secured, "mortgage_2"), 150);
  assert.equal(line(r.secured, "debt_auto"), 21);
  assert.equal(line(r.secured, "debt_student"), 22);
  assert.equal(line(r.secured, "debt_recreation"), 23);
  assert.equal(line(r.secured, "debt_taxes"), 24);
  assert.equal(line(r.secured, "debt_other"), 26);
  assert.equal(line(r.secured, "other_loans"), 95); // personal 25 + property loan 70
  assert.equal(line(r.unsecured, "credit_cards"), 23);
  assert.equal(line(r.unsecured, "store_cards"), 13);
  assert.equal(dollars(r.secured.totalCents), 1661);
  assert.equal(dollars(r.unsecured.totalCents), 36);
});

test("cards paid in full add no payment, even if stale entries exist", () => {
  const r = Budget.calculate({ debt_types: ["cards"], cards_balance: "no", cards: [{ card_payment: 99 }] });
  assert.equal(r.unsecured.totalCents, 0);
});

test("salary and bonus never enter the budget; spouse income needs a spouse", () => {
  const r = Budget.calculate({
    me_work: "self", me_draw: 2000, me_salary: 99999, me_bonus: 5000,
    spouse_has: "no", spouse_work: "employed", spouse_takehome: 3000
  });
  assert.equal(dollars(r.income.totalCents), 2000);
});

test("answers that no longer apply are ignored", () => {
  // Renting, but old owner answers are still in the data.
  const r = Budget.calculate({
    home_status: "rent", home_rent: 800,
    mortgage_has: "yes", mortgage_payment: 1500, mortgage_includes: "ns",
    home_hoa_has: "yes", home_hoa: 90, proptax_amount: 1200, proptax_freq: "yearly",
    ins_types: ["home"], ins_home: [{ ins_premium: 1200, ins_freq: "yearly" }]
  });
  assert.equal(dollars(r.secured.totalCents), 800);
  assert.equal(r.living.totalCents, 0);
  assert.equal(r.incomplete, false);
});

test("formatCents", () => {
  assert.equal(Budget.formatCents(159000), "$1,590");
  assert.equal(Budget.formatCents(-137000), "-$1,370");
  assert.equal(Budget.formatCents(1234567), "$12,345.67");
  assert.equal(Budget.formatCents(5), "$0.05");
  assert.equal(Budget.formatCents(0), "$0");
});
