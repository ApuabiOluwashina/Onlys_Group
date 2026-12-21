/*
 * Site settings — the only file you need to edit once.
 *
 * API_URL: paste the Web App URL you get after deploying the Apps Script
 *          (it ends in /exec). Leave it as it is and the site runs on the
 *          built-in default content (js/defaults.js).
 * CACHE_MINUTES: how long a visitor's browser reuses the last copy of the
 *          sheet before asking for a fresh one. The site always shows the
 *          cached copy first, then updates in the background.
 * WAIT_MS: on a visitor's very first visit (no cache yet) the page waits up
 *          to this long for the sheet before showing default content, so
 *          people don't see the placeholder brand flash up.
 */
window.ONLYS_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbxRVP2fWeNKUlfflpfTHclkvJd5jubgl4wbNq3_xxOI26KbqgjDlaat9Aw9LggnKL2a/exec",
  CACHE_MINUTES: 10,
  WAIT_MS: 2500
};

/* (no need to edit below) hide the page briefly on a first visit while the sheet loads */
try {
  if (/^http/.test(window.ONLYS_CONFIG.API_URL) && !localStorage.getItem('onlys_cms_cache_v1')) {
    document.documentElement.classList.add('cms-wait');
  }
} catch (e) {}
