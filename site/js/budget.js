/*
 * Household budget calculation. No page code in here: it takes the form's
 * answers as a plain object and returns totals. Runs in the browser
 * (window.Budget) and in Node (module.exports) for tests.
 *
 * Rules follow section 4 of the build prompt:
 * - whole cents; each converted amount is rounded half up, then added
 * - "Not sure" is never 0: the amount is left out and listed as missing
 * - nothing is counted twice (paycheck premiums, escrowed taxes/insurance,
 *   cards paid in full)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Budget = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FREQ_DIVISOR = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 };

  // Which budget line each insurance type fills.
  var INSURANCE_LINE = {
    auto: "ins_auto_line",
    home: "ins_home_line",
    renters: "ins_home_line",
    health: "ins_health_line",
    dental: "ins_health_line",
    life: "ins_life_line",
    disability: "ins_life_line",
    umbrella: "ins_other_line",
    other: "ins_other_line"
  };
  var PAYCHECK_TYPES = { life: 1, health: 1, dental: 1, disability: 1 };
  var INSURANCE_NAME = {
    auto: "Auto insurance", home: "Home insurance", renters: "Renters insurance",
    life: "Life insurance", health: "Health insurance", dental: "Dental insurance",
    disability: "Disability insurance", umbrella: "Umbrella insurance", other: "Other insurance"
  };

  var LIVING_FIXED = [
    ["exp_groceries", "Food (In-home/Groceries)"],
    ["exp_dining", "Food (Out-of-home)"],
    ["exp_electric", "Electric Bill"],
    ["exp_heating", "Gas and Oil Bill"],
    ["exp_water", "Water Bill"],
    ["exp_trash", "Trash Disposal"],
    ["exp_phone", "Phone Bill"],
    ["exp_internet", "Cable TV/Satellite/Internet"],
    ["exp_clothing", "Clothing Purchase"],
    ["exp_personal", "Personal Care (Grooming)"],
    ["exp_laundry", "Laundry/Dry Cleaning"],
    ["exp_household", "Household Items/Subscriptions"],
    ["exp_prescriptions", "Prescriptions"],
    ["exp_donations", "Charitable Donations"]
  ];

  var INCOME_TYPES = [
    ["ss", "Social Security"],
    ["pension", "Pension/Retirement"],
    ["support", "Alimony/Child Support"],
    ["interest", "Interest on Accounts"],
    ["dividends", "Investment Dividends"],
    ["other", "Other Income"]
  ];

  var DEBT_TYPES = [
    ["student", "Student Loans"],
    ["auto", "Auto Loans/Leases"],
    ["recreation", "Recreation"],
    ["taxes", "Past Due Taxes"],
    ["other", "Other Debts"],
    ["personal", "Other Loans"]
  ];

  function isNotSure(flag) {
    if (Array.isArray(flag)) return flag.length > 0;
    return flag === true || flag === "ns";
  }

  function toCents(value) {
    if (value === null || value === undefined || value === "") return null;
    var n = typeof value === "number" ? value : Number(String(value).replace(/[$,\s]/g, ""));
    if (!isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }

  /** Monthly cents for an amount paid at the given frequency, rounded half up. */
  function toMonthlyCents(cents, freq) {
    var d = FREQ_DIVISOR[freq];
    if (!d) return null;
    return Math.floor((2 * cents + d) / (2 * d));
  }

  function has(list, value) {
    return Array.isArray(list) && list.indexOf(value) !== -1;
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function calculate(data) {
    data = data || {};
    var missing = [];
    var missingSeen = {};

    function flag(key, label) {
      if (missingSeen[key]) return;
      missingSeen[key] = true;
      missing.push({ key: key, label: label });
    }

    function group() {
      return { lines: [], byKey: {}, total: 0 };
    }

    function add(grp, key, label, cents) {
      var line = grp.byKey[key];
      if (!line) {
        line = grp.byKey[key] = { key: key, label: label, cents: 0 };
        grp.lines.push(line);
      }
      line.cents += cents;
      grp.total += cents;
    }

    /**
     * Read a Money answer from `obj`. Returns monthly cents, or null when it
     * is unanswered or "Not sure" (in which case it is flagged as missing).
     */
    function money(obj, id, missKey, missLabel, freq) {
      if (isNotSure(obj[id + "_ns"])) {
        flag(missKey, missLabel);
        return null;
      }
      var cents = toCents(obj[id]);
      if (cents === null) return null;
      if (freq === undefined) return cents;
      return toMonthlyCents(cents, freq);
    }

    function addMoney(grp, key, label, obj, id, missKey, missLabel, freq) {
      var cents = money(obj, id, missKey || id, missLabel || label, freq);
      if (cents !== null) add(grp, key, label, cents);
    }

    var income = group();
    var living = group();
    var secured = group();
    var unsecured = group();

    var hasSpouse = data.spouse_has === "yes";
    var hasChildren = data.children_has === "yes";
    var ownsHome = data.home_status === "own" || data.home_status === "own_lot";
    var hasMortgage = ownsHome && data.mortgage_has === "yes";
    var includes = hasMortgage ? data.mortgage_includes : undefined;

    // ----- Income -----
    function pay(prefix, key, label) {
      var work = data[prefix + "_work"];
      if (work === "employed") addMoney(income, key, label, data, prefix + "_takehome");
      else if (work === "self") addMoney(income, key, label, data, prefix + "_draw");
    }
    pay("me", "salary", "Salary/Wages/Business Draw");
    if (hasSpouse) pay("spouse", "salary_spouse", "Salary or Wages (Spouse)");

    INCOME_TYPES.forEach(function (t) {
      if (has(data.income_types, t[0])) {
        addMoney(income, "income_" + t[0], t[1], data, "income_" + t[0] + "_amount");
      }
    });

    // ----- Home -----
    if (data.home_status === "rent") addMoney(secured, "rent", "Rent", data, "home_rent");
    if (data.home_status === "own_lot") addMoney(secured, "land_lease", "Land Lease", data, "home_lot_lease");

    if (ownsHome && data.home_hoa_has === "yes") {
      addMoney(living, "hoa", "Homeowner/Condo Fee", data, "home_hoa");
    }

    if (hasMortgage) {
      addMoney(secured, "mortgage_1", "1st Mortgage", data, "mortgage_payment");
      if (data.homeloans_has === "yes") {
        list(data.homeloans).forEach(function (loan, i) {
          addMoney(secured, "mortgage_2", "2nd Mortgage", loan || {}, "hl_payment",
            "homeloans." + i, "Other home loan payment");
        });
      }
      if (includes === "ns") {
        flag("proptax", "Property taxes");
        flag("home_insurance", "Home insurance");
      }
    }

    // Property taxes are asked (and counted) only when the mortgage payment
    // does not already include them.
    var taxesSeparate = ownsHome && (!hasMortgage || includes === "insurance" || includes === "neither");
    if (taxesSeparate) {
      addMoney(living, "proptax", "Property Taxes", data, "proptax_amount",
        "proptax", "Property taxes", data.proptax_freq || "none");
    }

    // ----- Other real estate -----
    if (data.property_has === "yes") {
      list(data.properties).forEach(function (p, i) {
        p = p || {};
        var n = "Property " + (i + 1);
        if (p.prop_loan_has === "yes") {
          addMoney(secured, "other_loans", "Other Loans", p, "prop_loan_payment",
            "properties." + i + ".loan", n + " loan payment");
        }
        addMoney(living, "prop_costs", "Other Property Costs", p, "prop_costs",
          "properties." + i + ".costs", n + " monthly costs");
        if (p.prop_rented === "yes") {
          addMoney(income, "rent_income", "Real Estate Rent (Income)", p, "prop_rent",
            "properties." + i + ".rent", n + " rent collected");
        }
      });
    }

    // ----- Insurance -----
    var insLabels = {
      ins_auto_line: "Auto Insurance",
      ins_home_line: "Homeowner/Renters Insurance",
      ins_health_line: "Health and Dental Insurance",
      ins_life_line: "Life and Disability Insurance",
      ins_other_line: "Other Insurance"
    };
    Object.keys(INSURANCE_LINE).forEach(function (type) {
      if (!has(data.ins_types, type)) return;
      if (type === "home" && !ownsHome) return;
      if (type === "renters" && ownsHome) return;
      list(data["ins_" + type]).forEach(function (policy, i) {
        policy = policy || {};
        var missKey = "ins_" + type + "." + i;
        var missLabel = INSURANCE_NAME[type] + " premium";

        if (type === "home" && hasMortgage) {
          // Already in the mortgage payment, or unknown (flagged above).
          if (includes === "insurance" || includes === "both" || includes === "ns") return;
        }
        if (PAYCHECK_TYPES[type]) {
          if (policy.ins_paycheck === "yes") return; // already reduced take-home pay
          if (policy.ins_paycheck === "ns") {
            flag(missKey, missLabel);
            return;
          }
        }
        addMoney(living, INSURANCE_LINE[type], insLabels[INSURANCE_LINE[type]], policy,
          "ins_premium", missKey, missLabel, policy.ins_freq || "none");
      });
    });

    // ----- Debts -----
    if (has(data.debt_types, "cards") && data.cards_balance === "yes") {
      list(data.cards).forEach(function (c, i) {
        addMoney(unsecured, "credit_cards", "Credit Cards", c || {}, "card_payment",
          "cards." + i, "Credit card payment");
      });
    }
    if (has(data.debt_types, "stores") && data.stores_balance === "yes") {
      list(data.stores).forEach(function (c, i) {
        addMoney(unsecured, "store_cards", "Other", c || {}, "card_payment",
          "stores." + i, "Store card payment");
      });
    }
    DEBT_TYPES.forEach(function (t) {
      if (!has(data.debt_types, t[0])) return;
      list(data["debt_" + t[0]]).forEach(function (d, i) {
        addMoney(secured, t[0] === "personal" ? "other_loans" : "debt_" + t[0], t[1], d || {},
          "debt_payment", "debt_" + t[0] + "." + i, t[1] + " payment");
      });
    });

    // ----- Living expenses -----
    LIVING_FIXED.forEach(function (e) {
      addMoney(living, e[0], e[1], data, e[0]);
    });
    if (data.vehicle_has === "yes") addMoney(living, "exp_vehicle", "Auto Gas and Repair", data, "exp_vehicle");
    if (hasChildren && has(data.kidcost_types, "childcare")) {
      addMoney(living, "exp_childcare", "Child Care", data, "exp_childcare");
    }
    if (hasChildren && has(data.kidcost_types, "activities")) {
      addMoney(living, "exp_activities", "Children's Activities", data, "exp_activities");
    }
    if (data.tuition_has === "yes") {
      addMoney(living, "exp_tuition", "Tuition and School Supplies", data, "exp_tuition");
    }
    if (data.support_has === "yes") {
      addMoney(living, "exp_support", "Alimony/Child Support (outgoing)", data, "exp_support");
    }
    if (has(data.service_types, "security")) {
      addMoney(living, "exp_security", "Security Services (Alarm)", data, "exp_security");
    }
    if (has(data.service_types, "property")) {
      addMoney(living, "exp_property_services", "Property Services (Garden, Pool)", data, "exp_property_services");
    }
    if (has(data.service_types, "memberships")) {
      addMoney(living, "exp_memberships", "Memberships", data, "exp_memberships");
    }

    // ----- Totals -----
    var disposable = income.total - living.total - secured.total - unsecured.total;
    var percent = null;
    if (income.total > 0) {
      percent = (Math.round((disposable / income.total) * 1000) / 10).toFixed(1);
      if (percent === "-0.0") percent = "0.0";
    }

    function out(grp) {
      return { lines: grp.lines, totalCents: grp.total };
    }

    return {
      income: out(income),
      living: out(living),
      secured: out(secured),
      unsecured: out(unsecured),
      disposableCents: disposable,
      disposablePercent: percent, // string with one decimal, or null when income is 0
      disposablePercentText: percent === null ? "N/A" : percent + "%",
      incomplete: missing.length > 0,
      status: missing.length > 0 ? "Estimate, incomplete" : "Complete",
      missing: missing
    };
  }

  function formatCents(cents) {
    var neg = cents < 0;
    var abs = Math.abs(cents);
    var dollars = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var rem = abs % 100;
    var text = "$" + dollars + (rem ? "." + (rem < 10 ? "0" : "") + rem : "");
    return neg ? "-" + text : text;
  }

  return {
    calculate: calculate,
    toMonthlyCents: toMonthlyCents,
    formatCents: formatCents,
    isNotSure: isNotSure
  };
});
