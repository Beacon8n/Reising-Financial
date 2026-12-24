/*
 * FormKit: small helpers for writing a Beacon form definition, shared by every
 * client. A client file (clients/<name>/form.js) calls these to build plain
 * SurveyJS JSON. Nothing here touches the page.
 *
 * Conventions:
 * - Money / Percent / Whole-number questions come as a pair: the amount
 *   question `id` and a one-box "Not sure" question `id_ns`. "Not sure" is its
 *   own state and is never stored as 0.
 * - Yes/No answers are stored as "yes" / "no".
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FormKit = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var NOT_SURE = "ns";

  /** Register the few custom properties the helpers use. Call once. */
  function register(Survey) {
    var S = Survey.Serializer;
    function add(cls, prop) {
      if (!S.findProperty(cls, prop.name.split(":")[0])) S.addProperty(cls, prop);
    }
    add("page", { name: "section" });
    add("page", { name: "solo:boolean", default: false });
    add("question", { name: "kind" });
    add("question", { name: "notSureFor" });
    add("question", { name: "ownerChoices" });
    add("question", { name: "ownerOther:boolean", default: false });
    add("question", { name: "peopleChoices:boolean", default: false });
    add("page", { name: "view" });
    add("text", { name: "sensitive:boolean", default: false });
  }

  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (src) for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
    }
    return target;
  }

  /**
   * Build a helper set. Inside a repeating set, pass inPanel = true so that
   * expressions point at the same entry ({panel.id}).
   */
  function scope(inPanel) {
    var ref = function (id) { return "{" + (inPanel ? "panel." : "") + id + "}"; };

    function base(id, title, opts) {
      opts = opts || {};
      var q = { name: id, title: title };
      if (opts.req) q.isRequired = true;
      if (opts.help) q.description = opts.help;
      if (opts.showIf) q.visibleIf = opts.showIf;
      if (opts.sameRow) q.startWithNewLine = false;
      return q;
    }

    function text(id, title, opts) {
      return assign(base(id, title, opts), { type: "text", autocomplete: "off" }, opts && opts.extra);
    }

    function longText(id, title, opts) {
      return assign(base(id, title, opts), { type: "comment", rows: 4, autocomplete: "off" });
    }

    function phone(id, title, opts) {
      return assign(text(id, title, opts), {
        inputType: "tel", maskType: "pattern", maskSettings: { pattern: "(999) 999-9999", saveMaskedValue: true },
        validators: [{ type: "regex", regex: "^\\(\\d{3}\\) \\d{3}-\\d{4}$", text: "Enter a 10-digit phone number." }],
        kind: "phone"
      });
    }

    function email(id, title, opts) {
      return assign(text(id, title, opts), { inputType: "email", validators: [{ type: "email" }], kind: "email" });
    }

    /** Birth date: typed as MM/DD/YYYY, shown as dots with a Show button. */
    function birthDate(id, title, opts) {
      var today = new Date();
      var iso = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
      return assign(text(id, title, opts), {
        maskType: "datetime",
        maskSettings: { pattern: "mm/dd/yyyy", min: "1900-01-01", max: iso },
        placeholder: "MM/DD/YYYY", sensitive: true, kind: "date"
      });
    }

    function number(id, title, opts) {
      return assign(text(id, title, opts), {
        maskType: "numeric",
        maskSettings: { allowNegativeValues: false, precision: (opts && opts.precision) || 0, min: 0 },
        kind: "number", inputTextAlignment: "left"
      });
    }

    // Amount + "Not sure" pair.
    function withNotSure(amount, id, title, opts) {
      opts = opts || {};
      delete amount.isRequired;
      if (opts.req) {
        amount.requiredIf = ref(id + "_ns") + " empty";
        amount.requiredErrorText = "Enter an amount or choose Not sure.";
      }
      amount.resetValueIf = ref(id + "_ns") + " notempty";
      var ns = {
        type: "checkbox", name: id + "_ns", title: "Not sure: " + title, titleLocation: "hidden",
        choices: [{ value: NOT_SURE, text: "Not sure" }],
        resetValueIf: ref(id) + " notempty",
        notSureFor: id, kind: "notsure"
      };
      if (opts.showIf) ns.visibleIf = opts.showIf;
      return [amount, ns];
    }

    /** Dollar amount, 0 or more, with "Not sure". Returns two questions. */
    function money(id, title, opts) {
      var q = assign(text(id, title, opts), {
        maskType: "currency",
        maskSettings: { allowNegativeValues: false, precision: 2, min: 0 },
        kind: "money", inputTextAlignment: "left"
      });
      return withNotSure(q, id, title, opts);
    }

    /** Percent 0-100 with "Not sure". */
    function percent(id, title, opts) {
      var q = assign(text(id, title, opts), {
        maskType: "numeric",
        maskSettings: { allowNegativeValues: false, precision: 3, min: 0, max: 100 },
        kind: "percent", inputTextAlignment: "left"
      });
      return withNotSure(q, id, title, opts);
    }

    /** Whole number, 0 or more, with "Not sure". */
    function whole(id, title, opts) {
      var q = assign(text(id, title, opts), {
        maskType: "numeric",
        maskSettings: { allowNegativeValues: false, precision: 0, min: 0 },
        kind: "whole", inputTextAlignment: "left"
      });
      return withNotSure(q, id, title, opts);
    }

    /** Number that may have decimals (for example shares), with "Not sure". */
    function decimal(id, title, opts) {
      var q = assign(text(id, title, opts), {
        maskType: "numeric",
        maskSettings: { allowNegativeValues: false, precision: 4, min: 0 },
        kind: "number", inputTextAlignment: "left"
      });
      return withNotSure(q, id, title, opts);
    }

    /** One choice from a list. choices: [[value, text], ...] */
    function choice(id, title, choices, opts) {
      return assign(base(id, title, opts), {
        type: "radiogroup",
        choices: choices.map(function (c) { return { value: c[0], text: c[1] }; })
      });
    }

    function yesNo(id, title, opts) {
      return choice(id, title, [["yes", "Yes"], ["no", "No"]], opts);
    }

    /** Yes / No / Not sure, stored as "yes" / "no" / "ns". */
    function yesNoNs(id, title, opts) {
      return choice(id, title, [["yes", "Yes"], ["no", "No"], [NOT_SURE, "Not sure"]], opts);
    }

    /**
     * "Who is insured?" Choose all that apply. The page fills in the people
     * from the family answers, the same way as "Who owns it?".
     */
    function people(id, title, opts) {
      return assign(base(id, title, opts), {
        type: "checkbox", choices: [{ value: "me", text: "Me" }, { value: "family", text: "Whole family" }],
        peopleChoices: true
      });
    }

    /** Choose all that apply, with an exclusive "None". */
    function multi(id, title, choices, opts) {
      return assign(base(id, title, opts), {
        type: "checkbox", showNoneItem: true, noneText: "None",
        choices: choices.map(function (c) {
          var item = { value: c[0], text: c[1] };
          if (c[2]) item.visibleIf = c[2];
          return item;
        })
      });
    }

    /** "Who owns it?" The page fills in the choices from the family answers. */
    function owner(id, title, opts) {
      opts = opts || {};
      return assign(base(id, title, opts), {
        type: "radiogroup", choices: [{ value: "me", text: "Me" }],
        ownerChoices: opts.noJoint ? "noJoint" : "full", ownerOther: !!opts.other
      });
    }

    /** Repeating set. `elements` come from scope(true). */
    function repeat(id, title, noun, elements, opts) {
      return assign(base(id, title, opts), {
        type: "paneldynamic", displayMode: "list",
        panelCount: 1, minPanelCount: 1,
        templateTitle: noun.charAt(0).toUpperCase() + noun.slice(1) + " {panelIndex}",
        addPanelText: "Add another " + noun, removePanelText: "Remove this " + noun,
        confirmDelete: true, confirmDeleteText: "Remove this " + noun + "?",
        templateElements: flat(elements)
      });
    }

    return {
      ref: ref, text: text, longText: longText, phone: phone, email: email, birthDate: birthDate,
      number: number, money: money, percent: percent, whole: whole, decimal: decimal, choice: choice, yesNo: yesNo,
      yesNoNs: yesNoNs, multi: multi, owner: owner, people: people, repeat: repeat
    };
  }

  function flat(items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (Array.isArray(it)) out = out.concat(flat(it));
      else if (it) out.push(it);
    });
    return out;
  }

  /**
   * A screen. opts.title = heading for a group of typed fields.
   * A page with one question (or one amount + Not sure) is "solo": the
   * question itself is the heading.
   */
  function page(name, section, elements, opts) {
    opts = opts || {};
    var els = flat(elements);
    var real = els.filter(function (e) { return e.kind !== "notsure"; });
    var p = { name: name, section: section, elements: els, solo: real.length === 1 && !opts.title };
    if (opts.title) p.title = opts.title;
    if (opts.help) p.description = opts.help;
    if (opts.showIf) p.visibleIf = opts.showIf;
    if (opts.view) p.view = opts.view;
    return p;
  }

  var FREQUENCY = [["monthly", "Monthly"], ["quarterly", "Quarterly"], ["semiannual", "Every 6 months"], ["yearly", "Yearly"]];

  return { register: register, scope: scope, page: page, flat: flat, FREQUENCY: FREQUENCY, NOT_SURE: NOT_SURE };
});
