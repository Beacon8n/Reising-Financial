// A made-up household that touches every kind of question in sections 1 to 9.
// Shared by the browser tests. Made-up answers only.
const { expenses } = require("./examples.js");
const NS = ["ns"];

// Children get the IDs child_1, child_2 in the order they are added.
const rich = () => Object.assign({
  me_name: "Pat Sample", me_dob: "03151980", spouse_has: "yes", spouse_name: "Jo Sample", spouse_dob: "04021981",
  children_has: "yes",
  children: [{ child_name: "Sam Sample", child_dob: "01012015" }, { child_name: "Lee Sample", child_dob: "02022018" }],
  me_work: "employed", me_employer: "Acme Co", me_salary: 85000, me_bonus_has: "no", me_takehome: 5200,
  spouse_work: "self", spouse_business: "Sample Studio, design", spouse_draw: 3100,
  income_types: ["interest"], income_interest_amount: 40,
  home_status: "own", home_value: 350000, home_owner: "joint", home_hoa_has: "yes", home_hoa: 90,
  mortgage_has: "yes", mortgage_payment: 2150, mortgage_balance: undefined, mortgage_balance_ns: NS,
  mortgage_includes: "taxes", homeloans_has: "no", property_has: "no",

  accounts_types: ["checking", "savings", "bonds", "annuity", "ira", "k401", "profit"],
  acct_checking: [
    { acct_institution: "Sample Bank", acct_owner: "joint", acct_balance: 2500 },
    { acct_institution: "Second Sample Bank", acct_owner: "me", acct_balance_ns: NS }
  ],
  acct_bonds: [{ acct_bond_type: "Series EE", acct_owner: "child_1" }],
  acct_k401: [{ acct_contribution: 6000, acct_match_has: "yes", acct_match: "4 percent" }],
  invest_types: ["stocks", "funds", "plan529", "other"],
  inv_stocks: [{ inv_name: "Sample Corp", inv_shares: 12.5, inv_owner: "spouse", inv_value: 3000 }],
  inv_funds: [{ inv_shares_ns: NS }],
  inv_plan529: [{ inv_owner: "child_2" }],
  assets_has: "yes", assets: [{ asset_name: "Sample painting", asset_owner: "me", asset_value: 1200 }],

  ins_types: ["auto", "home", "life", "health", "dental", "disability", "umbrella", "other"],
  ins_auto: [{ ins_premium: 900, ins_freq: "semiannual" }],
  ins_home: [{ ins_premium: 1800, ins_freq: "yearly" }],
  ins_life: [
    { ins_insured: ["me", "spouse"], ins_premium: 60, ins_freq: "monthly", ins_paycheck: "no",
      ins_life_type: "permanent", ins_cash_value: 5000, ins_loan_has: "yes", ins_loan: 800 },
    { ins_insured: ["child_2"], ins_premium: 20, ins_freq: "monthly", ins_paycheck: "ns", ins_life_type: "term" }
  ],
  ins_health: [{ ins_insured: ["family"], ins_premium: 400, ins_freq: "monthly", ins_paycheck: "yes" }],
  ins_dental: [{ ins_premium: 30, ins_freq: "monthly", ins_paycheck: "no" }],
  ins_disability: [{ ins_premium_ns: NS, ins_paycheck: "no" }],
  ins_umbrella: [{ ins_premium: 240, ins_freq: "yearly" }],
  ins_other: [{ ins_premium: 25, ins_freq: "quarterly" }],

  debt_types: ["cards", "stores", "auto", "student", "recreation", "taxes", "personal", "other"],
  cards_balance: "yes",
  cards: [{ card_name: "Sample Card", card_payment: 150, card_rate_ns: NS, card_balance: 2400, card_insured: "ns" }],
  stores_balance: "no",
  debt_auto: [{ debt_autotype: "lease", debt_payment: 310 }, { debt_autotype: "loan", debt_payment: 425, debt_balance: 9000 }],
  debt_student: [{ debt_payment: 210 }], debt_recreation: [{ debt_payment: 95 }], debt_taxes: [{ debt_payment: 50 }],
  debt_personal: [{ debt_payment: 75 }], debt_other: [{ debt_payment: 20 }],
  comments: "Made-up note for testing."
}, expenses({
  exp_groceries: 900, exp_dining: 300, exp_electric: undefined, exp_electric_ns: NS,
  vehicle_has: "yes", exp_vehicle: 320, kidcost_types: ["childcare", "activities"], exp_childcare: 900,
  exp_activities: 120, tuition_has: "yes", exp_tuition: 200, support_has: "yes", exp_support: 150,
  service_types: ["security", "property", "memberships"], exp_security: 35, exp_property_services: 60,
  exp_memberships: 45
}));

const RICH_NOT_SURE = [
  "Your mortgage: Unpaid balance",
  "Your checking accounts, Account 2: Current balance",
  "Your mutual funds, Fund 1: Number of shares",
  "Your life insurance, Policy 2: Is it taken out of a paycheck or pension before you're paid?",
  "Your disability insurance, Policy 1: Premium",
  "Your credit cards with a balance, Card 1: Interest rate",
  "Your credit cards with a balance, Card 1: Is the balance insured?",
  "Utilities: Electric"
];

const EVERYONE = ["Tax returns (last 3 years)", "Social Security statement", "Wills and trust documents, if you have them"];
const EMPLOYED = ["Paycheck stubs", "Company benefit booklet"];
const BANK = "Bank statements (last 3 months)";
const STATEMENTS = "Most recent statements and prospectus for your other accounts and investments";

module.exports = { rich, RICH_NOT_SURE, EVERYONE, EMPLOYED, BANK, STATEMENTS };
