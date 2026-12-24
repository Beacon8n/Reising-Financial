# Terrill Financial Group client questionnaire

A blank, working online form that replaces Terrill's paper Confidential
Questionnaire and Household Budget Worksheet. Built by Beacon Solutions.

**Answers go nowhere.** Nothing is submitted, saved, emailed, or sent. There is
no database, login, or staff page. Answers live only in the open browser page
and disappear when it is refreshed or closed. Use made-up answers only.

Status: **Phase 2 complete.** All nine sections, the review screen, the "what
to bring" checklist and the closing screen. The budget bar reads "Budget so
far" while questions are being answered; the review screen shows the full
totals.

## Open it

    npm install        # first time only
    npm start

Then open the address it prints: `http://localhost:4173/` on this Mac, or the
"On your phone" address from a phone on the same Wi-Fi. Press Control+C to
stop. `npm run start:mac-only` keeps it off the Wi-Fi.

A public preview of the `site/` folder is also published with GitHub Pages at
https://beacon8n.github.io/Reising-Financial/ (the `gh-pages` branch of
Beacon8n/Reising-Financial). It is the same blank form: nothing is saved or sent.

## Tests

    npm test             # everything
    npm run test:unit    # budget rules and if-then logic (fast, no browser)
    npm run test:browser # real browser at 360 px and desktop

`tests/walk.js` fills in the real form from a plain list of answers, by mouse
or by keyboard only. The worked examples A to D live in `tests/examples.js` and
are used by both the unit tests and the browser tests.

VoiceOver is checked by hand: see `tests/VOICEOVER.md`.

## Layout

    site/                      everything the browser loads
      index.html               page shell and Content Security Policy
      js/budget.js             budget rules: one function, no page code
      js/form-kit.js           helpers for writing a form definition
      js/form-logic.js         child IDs, "Who owns it?" and "Who is insured?" choices
      js/review.js             what the review and "what to bring" screens list
      js/app.js                draws the form, the budget bar and the final screens
      css/base.css             layout shared by every client
      clients/terrill/form.js  the questions (IDs are stable: never rename or reuse)
      clients/terrill/brand.js wording, logo, theme, showBudget setting
      clients/terrill/theme.css colors and fonts
      vendor/, fonts/          self-hosted SurveyJS 3.5.0 (MIT) and Open Sans
    server.js                  local preview server
    scripts/vendor.js          copies library and font files from node_modules
    tests/                     made-up test data lives here, never in the form

Another Beacon client needs a new `clients/<name>/` folder (form.js, brand.js,
theme.css, logo) and its three paths in `index.html`. The budget rules in
`js/budget.js` follow Luke's worksheet.

## Keeping answers on the page

- No form action, fetch, beacon, webhook, email link, download, cookies,
  localStorage, sessionStorage, IndexedDB, URL parameters, or console output.
- Content Security Policy: `default-src 'none'`, scripts and styles from this
  folder only, `connect-src 'none'`, `form-action 'none'`. SurveyJS 3.5.0 needed
  **no** exception: there is no `unsafe-inline` for scripts or styles. The only
  allowance is `img-src data:` for small icons inside the SurveyJS stylesheet.
- No Social Security, account, or card number fields. Birth dates are masked on
  screen with a Show button, on the review screen too.
- The review screen has no print, download, copy, or email feature. The last
  button is "Finish" and leads to a closing screen with "Start over".
- Only the MIT-licensed SurveyJS Form Library is used (survey-core,
  survey-js-ui). Survey Creator, PDF Generator and Dashboard are not.
