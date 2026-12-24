/*
 * Terrill Financial Group: branding and wording. A new Beacon client needs
 * its own copy of this file, theme.css, and form.js. Nothing else changes.
 */
window.CLIENT_BRAND = {
  firm: "Terrill Financial Group",
  advisor: "Luke Reising",
  pageTitle: "Client Questionnaire · Terrill Financial Group",
  logo: "clients/terrill/tfg-logo.jpg",
  logoAlt: "Terrill Financial Group, LLC",

  // One setting controls whether the client sees budget totals.
  showBudget: true,
  budgetLabel: "Budget so far",

  text: {
    previewChip: "Preview",
    welcomeTitle: "Welcome",
    // Placeholder wording, needs approval.
    welcome: "This form helps us understand your financial picture so we can make the best use of our time together. Only questions that apply to you will appear. If you don't know an amount, choose Not sure and we'll go over it when we meet.",
    notice: "Preview only. Please use made-up answers. Nothing you enter is saved or sent.",
    start: "Get started",
    // Placeholder wording for the final screens, needs approval.
    reviewTitle: "Review your answers",
    reviewIntro: "Look over what you entered. Choose Edit to change anything.",
    edit: "Edit",
    backToReview: "Back to review",
    notSureTitle: "To go over when we meet",
    notSureNone: "Nothing was marked Not sure.",
    budgetTitle: "Monthly budget",
    bringTitle: "What to bring",
    bringIntro: "Based on your answers, please bring these to your meeting.",
    endTitle: "You've reached the end.",
    endBody: "This is a preview, so nothing was saved or sent.",
    startOver: "Start over",
    // Placeholder, to be confirmed by Luke.
    footer: "Investment Advisory services offered through O.N. Investment Management Company. Securities offered through The O.N. Equity Sales Company, Member FINRA/SIPC, One Financial Way, Cincinnati, OH 45242 (877) 663-7267."
  },

  // SurveyJS theme variables. Page chrome is styled in theme.css.
  theme: {
    themeName: "default",
    colorPalette: "light",
    isPanelless: true,
    cssVariables: {
      "--sjs-font-family": "\"Open Sans\", Tahoma, sans-serif",
      "--sjs-primary-backcolor": "#488337",
      "--sjs-primary-backcolor-dark": "#24421B",
      "--sjs-primary-backcolor-light": "rgba(72, 131, 55, 0.1)",
      "--sjs-primary-forecolor": "#ffffff",
      "--sjs-general-backcolor": "#ffffff",
      "--sjs-general-backcolor-dim": "#f6f8f4",
      "--sjs-general-backcolor-dim-light": "#ffffff",
      "--sjs-general-forecolor": "#2A2B2C",
      "--sjs-general-forecolor-light": "#5d6166",
      "--sjs-general-dim-forecolor": "#2A2B2C",
      "--sjs-general-dim-forecolor-light": "#5d6166",
      "--sjs-border-default": "#c9cec5",
      "--sjs-border-light": "#e1e5dd",
      "--sjs-special-red": "#b3261e",
      "--sjs-special-red-light": "rgba(179, 38, 30, 0.08)",
      "--sjs-corner-radius": "10px",
      "--sjs-base-unit": "8px"
    }
  }
};
