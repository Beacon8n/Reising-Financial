# Terrill Financial Group client questionnaire

A blank, working online form that replaces Terrill's paper Confidential
Questionnaire and Household Budget Worksheet. Built by Beacon Solutions.

**Answers go nowhere.** Nothing is submitted, saved, emailed, or sent. There is
no database, login, or staff page. Answers live only in the open browser page
and disappear when it is refreshed or closed. Use made-up answers only.

Status: **Phase 1** (sections 1 to 3 and the live "Partial budget"). Sections
4 to 9, the review screen, the document checklist and the closing screen are
Phase 2.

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

VoiceOver is checked by hand: see `tests/VOICEOVER.md`.

## Layout

    site/                      everything the browser loads
      index.html               page shell and Content Security Policy
      js/budget.js             budget rules: one function, no page code
      js/form-kit.js           helpers for writing a form definition
      js/form-logic.js         child IDs, "Who owns it?" choices
      js/app.js                draws the form and the budget bar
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
  screen with a Show button.
- Only the MIT-licensed SurveyJS Form Library is used (survey-core,
  survey-js-ui). Survey Creator, PDF Generator and Dashboard are not.
