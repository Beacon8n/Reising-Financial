/*
 * Page code: draws the form and the budget bar. Shared by every client.
 * Answers live only in this page's memory. Nothing here saves or sends them,
 * and nothing is written to the console.
 */
(function () {
  "use strict";

  var Survey = window.Survey;
  var SurveyUI = window.SurveyUI;
  var brand = window.CLIENT_BRAND;
  var form = window.CLIENT_FORM;
  var Budget = window.Budget;
  var Review = window.Review;

  var $ = function (id) { return document.getElementById(id); };
  var view = $("view");
  var stage = $("stage");
  var sectionLabel = $("sectionLabel");
  var progress = $("progress");
  var progressFill = $("progressFill");
  var budgetEl = $("budget");
  var budgetPanel = $("budgetPanel");
  var budgetToggle = $("budgetToggle");

  var survey = null;
  var revealed = {}; // question ids whose masked value is currently shown
  var editing = false; // came from an Edit button on the review screen
  var editedPage = null; // screen last opened with Edit, to put focus back
  var editBar = null;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.FormKit.register(Survey);
  Survey.settings.autoAdvanceDelay = reduceMotion ? 0 : 280;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---------- Chrome ----------
  document.title = brand.pageTitle;
  $("brandLogo").src = brand.logo;
  $("brandLogo").alt = brand.logoAlt;
  $("previewChip").textContent = brand.text.previewChip;
  $("legal").textContent = brand.text.footer;
  $("budgetName").textContent = brand.budgetLabel;

  function setProgress(fraction) {
    var pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
    progressFill.style.width = pct + "%";
    progress.setAttribute("aria-valuenow", String(pct));
  }

  // ---------- Welcome and end screens ----------
  function showWelcome() {
    survey = null;
    setProgress(0);
    sectionLabel.textContent = "";
    budgetEl.hidden = true;
    document.body.classList.remove("has-budget");
    var card = el("section", "screen");
    var h = el("h1", "screen-title", brand.text.welcomeTitle);
    h.tabIndex = -1;
    card.append(h, el("p", "screen-body", brand.text.welcome), el("p", "notice", brand.text.notice));
    var go = el("button", "btn btn-primary", brand.text.start);
    go.type = "button";
    go.addEventListener("click", startForm);
    card.append(go);
    view.replaceChildren(card);
  }

  function showEnd() {
    setProgress(1);
    sectionLabel.textContent = "";
    var card = el("section", "screen");
    var h = el("h1", "screen-title", brand.text.endTitle);
    h.tabIndex = -1;
    card.append(h, el("p", "screen-body", brand.text.endBody));
    var again = el("button", "btn", brand.text.startOver);
    again.type = "button";
    again.addEventListener("click", startOver);
    card.append(again);
    view.replaceChildren(card);
    h.focus();
  }

  function startOver() {
    revealed = {};
    editing = false;
    editedPage = null;
    if (survey) survey.dispose();
    showWelcome();
    closeBudget();
    var h = view.querySelector("h1");
    if (h) h.focus();
    window.scrollTo(0, 0);
  }

  // ---------- Form ----------
  function isChoiceOnly(page) {
    var qs = page.questions.filter(function (q) { return q.isVisible; });
    return page.solo && qs.length === 1 && qs[0].getType() === "radiogroup";
  }

  function onPage() {
    var page = survey.currentPage;
    if (!page) return;
    // Tapping an answer moves on only for a single-choice screen. Screens of
    // typed fields always wait for Next.
    // A screen opened with Edit also waits, so a changed answer can be checked
    // before going back to the review.
    if (page.view) editing = false;
    survey.autoAdvanceEnabled = isChoiceOnly(page) && !(editing && page.name === editedPage);
    view.setAttribute("data-page", page.name);
    if (editBar) editBar.hidden = !editing;
    // The budget bar is for the question screens. The review screen shows the
    // totals in the page instead.
    var bar = brand.showBudget && !page.view;
    if (!bar) closeBudget();
    budgetEl.hidden = !bar;
    document.body.classList.toggle("has-budget", bar);
    sectionLabel.textContent = page.section || "";
    setProgress(survey.visiblePageCount ? survey.currentPageNo / survey.visiblePageCount : 0);
    window.scrollTo(0, 0);
    // Make sure focus is on the new screen's first field.
    window.setTimeout(function () {
      if (!survey || survey.currentPage !== page || view.contains(document.activeElement)) return;
      var first = view.querySelector(".sd-page input:not([readonly]), .sd-page textarea, .sd-page button");
      if (first) first.focus();
    }, 60);
  }

  function nextQuestionAfter(question) {
    var list = (question.parent && question.parent.questions) || [];
    var i = list.indexOf(question);
    for (var j = i + 1; j < list.length; j++) {
      if (list[j].isVisible && list[j].kind !== "notsure" && list[j].kind !== "hidden-id") return list[j];
    }
    return null;
  }

  function onNotSure(question) {
    if (!question || question.kind !== "notsure" || question.isEmpty()) return;
    var page = survey.currentPage;
    if (page && page.solo && question.page === page && !question.data.panel) {
      window.setTimeout(function () {
        if (survey && survey.currentPage === page) {
          if (survey.isLastPage) return;
          survey.nextPage();
        }
      }, Survey.settings.autoAdvanceDelay);
    } else {
      var next = nextQuestionAfter(question);
      if (next) next.focus();
    }
  }

  function decorateQuestion(question, root) {
    if (!root) return;
    var input = root.querySelector("input");
    if (input) {
      if (question.kind === "money" || question.kind === "percent" || question.kind === "number") {
        input.setAttribute("inputmode", "decimal");
      } else if (question.kind === "whole") {
        input.setAttribute("inputmode", "numeric");
      }
      if (question.getType() === "text") {
        input.setAttribute("autocomplete", "off");
        input.setAttribute("autocorrect", "off");
        input.setAttribute("spellcheck", "false");
      }
    }
    if (question.sensitive && input && !root.querySelector(".reveal")) {
      var btn = el("button", "reveal");
      btn.type = "button";
      var sync = function () {
        var on = !!revealed[question.id];
        btn.textContent = on ? "Hide" : "Show";
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.setAttribute("aria-label", (on ? "Hide " : "Show ") + question.title);
        root.classList.toggle("is-masked", !on);
      };
      btn.addEventListener("click", function () {
        revealed[question.id] = !revealed[question.id];
        sync();
      });
      sync();
      var box = root.querySelector(".sd-formbox") || input;
      box.insertAdjacentElement("afterend", btn);
    } else if (question.sensitive) {
      root.classList.toggle("is-masked", !revealed[question.id]);
    }
  }

  function startForm() {
    survey = new Survey.Model(form.json);
    survey.applyTheme(brand.theme);
    window.FormLogic.attach(survey);

    survey.onUpdateQuestionCssClasses.add(function (_, o) {
      var q = o.question;
      var extra = "";
      if (q.kind) extra += " bk-" + q.kind;
      if (q.sensitive && !revealed[q.id]) extra += " is-masked";
      if (q.ownerChoices) extra += " bk-owner";
      if (extra) o.cssClasses.mainRoot = (o.cssClasses.mainRoot || "") + extra;
    });
    survey.onUpdatePageCssClasses.add(function (_, o) {
      o.cssClasses.page.root = (o.cssClasses.page.root || "") + (o.page.solo ? " bk-solo" : " bk-group");
    });
    survey.onAfterRenderQuestion.add(function (_, o) {
      var p = o.question.page;
      if (p && p.view && o.question.getType() === "html") drawView(p.view, o.htmlElement);
      else decorateQuestion(o.question, o.htmlElement);
    });

    survey.onCurrentPageChanged.add(onPage);
    survey.onValueChanged.add(function (_, o) {
      onNotSure(o.question);
      updateBudget();
    });
    survey.onDynamicPanelValueChanged.add(function (_, o) {
      var q = o.panel && o.panel.getQuestionByName(o.name);
      onNotSure(q);
      updateBudget();
    });
    survey.onDynamicPanelRemoved.add(updateBudget);
    survey.onDynamicPanelAdded.add(updateBudget);
    survey.onComplete.add(function () {
      budgetEl.hidden = true;
      document.body.classList.remove("has-budget");
      showEnd();
    });

    var host = el("div", "survey-host");
    editBar = el("div", "edit-bar");
    editBar.hidden = true;
    var done = el("button", "btn", brand.text.backToReview);
    done.type = "button";
    done.addEventListener("click", backToReview);
    editBar.append(done);
    view.replaceChildren(host, editBar);
    SurveyUI.renderSurvey(survey, host);

    onPage();
    updateBudget();
  }

  // ---------- Review and "what to bring" screens ----------
  function pageByView(name) {
    return survey.pages.filter(function (p) { return p.view === name; })[0];
  }

  function editPage(name) {
    var target = survey.getPageByName(name);
    if (!target || !target.isVisible) return;
    editing = true;
    editedPage = name;
    survey.currentPage = target;
  }

  // Return to the review screen. Nothing required may be skipped on the way:
  // this screen is checked first, then any screen the change has opened up.
  function backToReview() {
    if (!survey.currentPage.validate(true, true)) return;
    var review = pageByView("review");
    var pages = survey.visiblePages;
    for (var i = 0; i < pages.length && pages[i] !== review; i++) {
      if (!pages[i].validate(false, false)) {
        survey.currentPage = pages[i];
        return;
      }
    }
    survey.currentPage = review;
  }

  function reviewValue(r) {
    var value = el("span", "review-value");
    if (!r.masked) {
      value.textContent = r.value;
      return value;
    }
    // Birth dates stay hidden until Show is pressed, as in the form.
    var text = el("span", "review-secret");
    var btn = el("button", "reveal");
    btn.type = "button";
    var sync = function () {
      var on = !!revealed[r.id];
      text.textContent = on ? r.value : "\u2022\u2022/\u2022\u2022/\u2022\u2022\u2022\u2022";
      if (on) text.removeAttribute("aria-label");
      else text.setAttribute("aria-label", "Hidden");
      btn.textContent = on ? "Hide" : "Show";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", (on ? "Hide " : "Show ") + r.label);
    };
    btn.addEventListener("click", function () {
      revealed[r.id] = !revealed[r.id];
      sync();
    });
    sync();
    value.append(text, btn);
    return value;
  }

  function reviewRows(list, hideLabel) {
    var box = el("div", "review-rows");
    list.forEach(function (r) {
      var line = el("div", "review-row");
      if (!hideLabel) line.append(el("span", "review-label", r.label));
      line.append(reviewValue(r));
      box.append(line);
    });
    return box;
  }

  function budgetRows(b) {
    var f = Budget.formatCents;
    return [
      row("Monthly take-home income", f(b.income.totalCents)),
      row("Living expenses", f(b.living.totalCents)),
      row("Secured debt payments", f(b.secured.totalCents)),
      row("Unsecured debt payments", f(b.unsecured.totalCents)),
      row("Disposable income", f(b.disposableCents), "is-total"),
      row("Disposable income %", b.disposablePercentText)
    ];
  }

  function drawReview(box) {
    var t = brand.text;
    var info = Review.build(survey);
    box.append(el("p", "screen-body", t.reviewIntro));
    info.sections.forEach(function (section) {
      var sec = el("section", "review-section");
      sec.append(el("h3", "review-section-title", section.title));
      section.pages.forEach(function (p) {
        var card = el("div", "review-card");
        card.setAttribute("data-review", p.name);
        var head = el("div", "review-card-head");
        head.append(el("h4", "review-card-title", p.label));
        var edit = el("button", "review-edit", t.edit);
        edit.type = "button";
        edit.setAttribute("aria-label", t.edit + ": " + p.label);
        edit.addEventListener("click", function () { editPage(p.name); });
        head.append(edit);
        card.append(head);
        if (p.rows.length) card.append(reviewRows(p.rows, p.solo && p.rows.length === 1 && !p.groups.length));
        p.groups.forEach(function (g) {
          card.append(el("h5", "review-group-title", g.title), reviewRows(g.rows));
        });
        sec.append(card);
      });
      box.append(sec);
    });

    var later = el("section", "review-section review-notsure");
    later.append(el("h3", "review-section-title", t.notSureTitle));
    if (info.notSure.length) {
      var ul = el("ul", "review-list");
      info.notSure.forEach(function (text) { ul.append(el("li", "", text)); });
      later.append(ul);
    } else {
      later.append(el("p", "review-none", t.notSureNone));
    }
    box.append(later);

    if (brand.showBudget) {
      var b = Budget.calculate(survey.data);
      var totals = el("section", "review-section review-budget");
      var head = el("div", "budget-head");
      head.append(el("h3", "review-section-title", t.budgetTitle));
      if (b.incomplete) head.append(el("span", "budget-status", b.status));
      totals.append(head);
      budgetRows(b).forEach(function (r) { totals.append(r); });
      box.append(totals);
    }
  }

  function drawBring(box) {
    box.append(el("p", "screen-body", brand.text.bringIntro));
    var ul = el("ul", "review-list bring-list");
    Review.bring(survey).forEach(function (text) { ul.append(el("li", "", text)); });
    box.append(ul);
  }

  function drawView(kind, root) {
    var old = root.querySelector(".bk-view");
    if (old) old.remove();
    var box = el("div", "bk-view bk-view-" + kind);
    var h = el("h2", "screen-title", kind === "review" ? brand.text.reviewTitle : brand.text.bringTitle);
    h.tabIndex = -1;
    box.append(h);
    if (kind === "review") drawReview(box);
    else drawBring(box);
    root.append(box);
    // Focus goes to the heading, or back to the Edit button that was used.
    var back = kind === "review" && editedPage
      ? box.querySelector('[data-review="' + editedPage + '"] .review-edit') : null;
    editedPage = null;
    window.setTimeout(function () {
      if (!box.isConnected) return;
      (back || h).focus();
      if (!back) window.scrollTo(0, 0);
    }, 80);
  }

  // ---------- Budget bar ----------
  function row(label, value, className) {
    var r = el("div", "budget-row" + (className ? " " + className : ""));
    r.append(el("span", "budget-row-label", label), el("span", "budget-row-value", value));
    return r;
  }

  function updateBudget() {
    if (!survey || !brand.showBudget) return;
    var b = Budget.calculate(survey.data);
    var f = Budget.formatCents;
    $("budgetFigure").textContent = f(b.disposableCents);

    var frag = document.createDocumentFragment();
    var head = el("div", "budget-head");
    head.append(el("h2", "budget-title", brand.budgetLabel));
    if (b.incomplete) head.append(el("span", "budget-status", b.status));
    frag.append(head);
    budgetRows(b).forEach(function (r) { frag.append(r); });
    if (b.missing.length) {
      frag.append(el("h3", "budget-sub", "To go over when we meet"));
      var ul = el("ul", "budget-missing");
      b.missing.forEach(function (m) { ul.append(el("li", "", m.label)); });
      frag.append(ul);
    }
    frag.append(el("p", "budget-note", "Updates as you answer. Based only on what has been entered so far."));
    budgetPanel.replaceChildren(frag);
  }

  function closeBudget() {
    budgetPanel.hidden = true;
    budgetToggle.setAttribute("aria-expanded", "false");
    budgetEl.classList.remove("is-open");
  }

  budgetToggle.addEventListener("click", function () {
    var open = budgetPanel.hidden;
    budgetPanel.hidden = !open;
    budgetToggle.setAttribute("aria-expanded", open ? "true" : "false");
    budgetEl.classList.toggle("is-open", open);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !budgetPanel.hidden) {
      closeBudget();
      budgetToggle.focus();
    }
  });

  // SurveyJS's "Remove this ...?" confirmation has no dialog role. Add one so
  // screen readers announce it.
  new MutationObserver(function () {
    var pops = view.querySelectorAll(".sv-popup--confirm:not([role])");
    for (var i = 0; i < pops.length; i++) {
      var msg = pops[i].querySelector(".sv-popup__content");
      pops[i].setAttribute("role", "alertdialog");
      pops[i].setAttribute("aria-modal", "true");
      pops[i].setAttribute("aria-label", msg ? msg.textContent : "Please confirm");
    }
  }).observe(view, { childList: true, subtree: true });

  showWelcome();
})();
