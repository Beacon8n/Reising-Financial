// Copies the pinned, MIT-licensed SurveyJS Form Library files and the Open Sans
// font files out of node_modules into site/, so the page loads everything from
// its own folder (no CDN). Run with: npm run vendor
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const copies = [
  ["node_modules/survey-core/survey.core.min.js", "site/vendor/survey.core.min.js"],
  ["node_modules/survey-core/survey-core.min.css", "site/vendor/survey-core.min.css"],
  ["node_modules/survey-js-ui/survey-js-ui.min.js", "site/vendor/survey-js-ui.min.js"],
  ["node_modules/@fontsource/open-sans/files/open-sans-latin-400-normal.woff2", "site/fonts/open-sans-400.woff2"],
  ["node_modules/@fontsource/open-sans/files/open-sans-latin-600-normal.woff2", "site/fonts/open-sans-600.woff2"],
  ["node_modules/@fontsource/open-sans/files/open-sans-latin-700-normal.woff2", "site/fonts/open-sans-700.woff2"],
  ["node_modules/@fontsource/open-sans/LICENSE", "site/fonts/OPEN-SANS-LICENSE.txt"]
];
for (const [from, to] of copies) {
  fs.copyFileSync(path.join(root, from), path.join(root, to));
  console.log("copied", to);
}
