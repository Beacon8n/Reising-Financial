// Worked examples A to D, shared by the unit tests and the browser tests.
// Made-up numbers only.
const NS = ["ns"];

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

const exampleB = () => Object.assign({
  spouse_has: "no", children_has: "no", me_work: "none", income_types: ["none"],
  home_status: "rent", home_rent: 950, property_has: "no",
  ins_types: ["renters"], ins_renters: [{ ins_premium: 180, ins_freq: "yearly" }],
  debt_types: ["cards"], cards_balance: "no"
}, expenses({ exp_groceries: 300, exp_electric: 60, exp_phone: 45 }));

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

const exampleD = () => Object.assign({
  spouse_has: "no", children_has: "no", me_work: "employed", me_takehome: 4000,
  income_types: ["none"],
  home_status: "own", home_hoa_has: "no",
  mortgage_has: "yes", mortgage_payment: 1200, mortgage_includes: "ns", homeloans_has: "no",
  property_has: "no",
  ins_types: ["home"], ins_home: [{ ins_premium: 1200, ins_freq: "yearly" }],
  debt_types: ["none"]
}, expenses({ exp_groceries: 400 }));


module.exports = { expenses, exampleA, exampleB, exampleC, exampleD };
