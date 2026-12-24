/*
 * Form logic that SurveyJS expressions cannot do alone. No page (DOM) code, so
 * it also runs in Node tests.
 *
 * - gives each child a stable hidden ID (child_id)
 * - fills every "Who owns it?" question from the family answers, and clears
 *   an owner answer that is no longer valid so it is asked again
 * - fills every "Who is insured?" list the same way, and drops a person who
 *   is no longer in the family
 * - clears a selected choice that is no longer offered
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FormLogic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function attach(survey, options) {
    options = options || {};
    var childrenName = options.childrenQuestion || "children";
    var counter = 0;
    var busy = false;

    function childrenQuestion() {
      return survey.getQuestionByName(childrenName);
    }

    function ensureChildIds() {
      var cq = childrenQuestion();
      if (!cq || !cq.isVisible || !cq.page || !cq.page.isVisible) return;
      var used = {};
      cq.panels.forEach(function (p) {
        var idq = p.getQuestionByName("child_id");
        if (idq && idq.value) used[idq.value] = true;
      });
      cq.panels.forEach(function (p) {
        var idq = p.getQuestionByName("child_id");
        if (idq && !idq.value) {
          var id;
          do { counter += 1; id = "child_" + counter; } while (used[id]);
          used[id] = true;
          idq.value = id;
        }
      });
    }

    // kind: "full" (Me, Spouse, Joint, children), "noJoint", or "people"
    // (Me, Spouse, children, Whole family).
    function ownerList(kind, withOther) {
      var data = survey.data;
      var list = [{ value: "me", text: "Me" }];
      if (data.spouse_has === "yes") {
        list.push({ value: "spouse", text: "Spouse" });
        if (kind === "full") list.push({ value: "joint", text: "Joint" });
      }
      if (data.children_has === "yes" && Array.isArray(data[childrenName])) {
        data[childrenName].forEach(function (c, i) {
          if (c && c.child_id) {
            list.push({ value: c.child_id, text: (c.child_name || "").trim() || "Child " + (i + 1) });
          }
        });
      }
      if (kind === "people") list.push({ value: "family", text: "Whole family" });
      if (withOther) list.push({ value: "other", text: "Other" });
      return list;
    }

    function sameChoices(question, list) {
      var cur = question.choices || [];
      if (cur.length !== list.length) return false;
      for (var i = 0; i < list.length; i++) {
        if (cur[i].value !== list[i].value || cur[i].text !== list[i].text) return false;
      }
      return true;
    }

    function applyOwner(question, isTemplate) {
      var list = ownerList(question.ownerChoices, question.ownerOther);
      if (!sameChoices(question, list)) question.choices = list;
      if (isTemplate) return;
      var v = question.value;
      if (v !== undefined && v !== null && v !== "" && !list.some(function (c) { return c.value === v; })) {
        question.clearValue();
      }
    }

    function applyPeople(question, isTemplate) {
      var list = ownerList("people", false);
      if (!sameChoices(question, list)) question.choices = list;
      if (isTemplate || !Array.isArray(question.value)) return;
      var kept = question.value.filter(function (v) { return list.some(function (c) { return c.value === v; }); });
      if (kept.length !== question.value.length) {
        if (kept.length) question.value = kept;
        else question.clearValue();
      }
    }

    // Clear a chosen value that is no longer offered (for example a choice
    // hidden by another answer).
    function sweepChoices(question) {
      var type = question.getType();
      if (type !== "radiogroup" && type !== "checkbox" && type !== "dropdown") return;
      if (question.ownerChoices || question.peopleChoices || question.isEmpty()) return;
      var offered = {};
      question.visibleChoices.forEach(function (c) { offered[c.value] = true; });
      if (type === "checkbox") {
        var kept = question.value.filter(function (v) { return offered[v]; });
        if (kept.length !== question.value.length) question.value = kept.length ? kept : undefined;
      } else if (!offered[question.value]) {
        question.clearValue();
      }
    }

    function eachQuestion(fn) {
      survey.getAllQuestions(false, false, false).forEach(function (question) {
        if (question.getType() === "paneldynamic") {
          question.template.questions.forEach(function (t) { fn(t, true); });
          question.panels.forEach(function (p) {
            p.questions.forEach(function (inner) { fn(inner, false); });
          });
        } else {
          fn(question, false);
        }
      });
    }

    function refresh() {
      if (busy) return;
      busy = true;
      try {
        ensureChildIds();
        eachQuestion(function (question, isTemplate) {
          if (question.ownerChoices) applyOwner(question, isTemplate);
          else if (question.peopleChoices) applyPeople(question, isTemplate);
          else if (!isTemplate) sweepChoices(question);
        });
      } finally {
        busy = false;
      }
    }

    survey.onValueChanged.add(refresh);
    survey.onDynamicPanelValueChanged.add(refresh);
    survey.onDynamicPanelAdded.add(refresh);
    survey.onDynamicPanelRemoved.add(refresh);
    survey.onCurrentPageChanged.add(refresh);
    refresh();

    return { refresh: refresh };
  }

  return { attach: attach };
});
