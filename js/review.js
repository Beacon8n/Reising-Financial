/*
 * Review helpers: turn the current answers into what the review and
 * "what to bring" screens show. No page (DOM) code, so it also runs in Node
 * tests. Nothing here stores or sends anything.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Review = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var NOT_SURE = "ns";

  function formatMoney(value) {
    var cents = Math.round(Number(value) * 100);
    var dollars = Math.floor(cents / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    var rem = cents % 100;
    return "$" + dollars + (rem ? "." + (rem < 10 ? "0" : "") + rem : "");
  }

  function formatDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    return m ? m[2] + "/" + m[3] + "/" + m[1] : String(value);
  }

  function choiceText(question, value) {
    var list = question.visibleChoices || [];
    for (var i = 0; i < list.length; i++) if (list[i].value === value) return list[i].text;
    return String(value);
  }

  function display(question) {
    var v = question.value;
    var type = question.getType();
    if (type === "checkbox") return (Array.isArray(v) ? v : [v]).map(function (x) { return choiceText(question, x); }).join(", ");
    if (type === "radiogroup") return choiceText(question, v);
    if (question.kind === "money") return formatMoney(v);
    if (question.kind === "percent") return v + "%";
    if (question.kind === "date") return formatDate(v);
    return String(v);
  }

  function skip(question) {
    return !question.isVisible || question.kind === "notsure" || question.kind === "hidden-id" ||
      question.getType() === "html";
  }

  /**
   * Walk the visible questions in `questions`. `each(question, notSure)` is
   * called for every answered question; notSure is true when its "Not sure"
   * box is ticked or its answer is the "Not sure" choice.
   */
  function answered(questions, each) {
    var byName = {};
    questions.forEach(function (q) { byName[q.name] = q; });
    questions.forEach(function (q) {
      if (skip(q) || q.getType() === "paneldynamic") return;
      var partner = byName[q.name + "_ns"];
      var unsure = !!(partner && partner.isVisible && !partner.isEmpty());
      if (!unsure && q.isEmpty()) return;
      each(q, unsure || (q.getType() === "radiogroup" && q.value === NOT_SURE));
    });
  }

  function rows(questions, prefix, notSure) {
    var out = [];
    answered(questions, function (q, unsure) {
      var partner = q.getType() === "text" && q.isEmpty();
      out.push({ id: q.id, label: q.title, value: partner ? "Not sure" : display(q), masked: !!q.sensitive && !partner });
      if (unsure) notSure.push(prefix + q.title);
    });
    return out;
  }

  /**
   * Everything the review screen lists.
   * Returns { sections: [{ title, pages: [{ name, label, solo, rows, groups }] }], notSure: [text] }.
   */
  function build(survey) {
    var sections = [];
    var notSure = [];
    survey.visiblePages.forEach(function (page) {
      if (page.view) return;
      var top = page.questions.filter(function (q) { return q.parent === page; });
      var first = top.filter(function (q) { return !skip(q); })[0];
      var label = page.title || (first ? first.title : page.name);
      var entry = {
        name: page.name, label: label, solo: !!page.solo,
        rows: rows(top, page.title ? page.title + ": " : "", notSure), groups: []
      };
      top.forEach(function (q) {
        if (q.getType() !== "paneldynamic" || !q.isVisible) return;
        q.panels.forEach(function (panel, i) {
          var title = panel.processedTitle || (q.title + " " + (i + 1));
          var r = rows(panel.questions, q.title + ", " + title + ": ", notSure);
          if (r.length) entry.groups.push({ title: title, rows: r });
        });
      });
      if (!entry.rows.length && !entry.groups.length) return;
      var section = sections[sections.length - 1];
      if (!section || section.title !== page.section) {
        section = { title: page.section, pages: [] };
        sections.push(section);
      }
      section.pages.push(entry);
    });
    return { sections: sections, notSure: notSure };
  }

  function has(list, value) {
    return Array.isArray(list) && list.indexOf(value) !== -1;
  }

  /** The "what to bring" list for these answers. */
  function bring(survey) {
    var d = survey.data;
    var list = [
      "Tax returns (last 3 years)",
      "Social Security statement",
      "Wills and trust documents, if you have them"
    ];
    if (d.me_work === "employed" || (d.spouse_has === "yes" && d.spouse_work === "employed")) {
      list.push("Paycheck stubs", "Company benefit booklet");
    }
    if (has(d.accounts_types, "checking") || has(d.accounts_types, "savings")) {
      list.push("Bank statements (last 3 months)");
    }
    var other = (d.accounts_types || []).concat(d.invest_types || []).filter(function (t) {
      return t !== "checking" && t !== "savings" && t !== "none";
    });
    if (other.length) list.push("Most recent statements and prospectus for your other accounts and investments");
    var ins = (d.ins_types || []).filter(function (t) { return t !== "none"; });
    if (ins.length) {
      var q = survey.getQuestionByName("ins_types");
      list.push("A copy of each insurance policy: " + ins.map(function (t) { return choiceText(q, t); }).join(", "));
    }
    return list;
  }

  return { build: build, bring: bring, formatMoney: formatMoney };
});
