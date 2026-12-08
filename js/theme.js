// Colour theme. "auto" follows the system or browser setting (prefers-color-scheme); "light" and
// "dark" override it. The choice is stored in the browser. This is a plain script loaded in <head>
// (not a module) so the page is drawn in the right colours from the start; main.js changes the
// choice through window.galopinTheme.
(() => {
  const KEY = 'galopin.theme';
  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let choice = 'auto';
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') choice = v;
  } catch { /* storage unavailable: follow the system */ }

  const apply = () => {
    const dark = choice === 'dark' || (choice === 'auto' && !!media && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  apply();
  if (media) media.addEventListener('change', apply);

  window.galopinTheme = {
    THEMES: ['auto', 'light', 'dark'],
    get: () => choice,
    set(value) {
      choice = value === 'light' || value === 'dark' ? value : 'auto';
      try {
        if (choice === 'auto') localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, choice);
      } catch { /* not remembered */ }
      apply();
    },
  };
})();
