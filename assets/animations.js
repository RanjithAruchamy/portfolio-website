/**
 * Page-wide enhancements: Dark/Light theme toggle, staggered card reveals,
 * and animated "Impact at a Glance" metric counters (respects prefers-reduced-motion).
 */
(() => {
  const THEME_KEY = 'ra_theme';
  const root = document.documentElement;
  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── 1. Theme Toggle ──
  const themeBtn = document.getElementById('theme-toggle');
  const sunSvg =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
  const moonSvg =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  function applyTheme(theme) {
    const normalized = theme === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', normalized);
    if (themeBtn) {
      themeBtn.innerHTML = normalized === 'light' ? moonSvg : sunSvg;
      themeBtn.setAttribute(
        'aria-label',
        normalized === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
      );
      themeBtn.setAttribute('aria-pressed', String(normalized === 'light'));
      themeBtn.title = normalized === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
    }
  }

  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  } catch {
    savedTheme = 'dark';
  }
  applyTheme(savedTheme);

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {}
    });
  }

  // ── 2. Staggered Grid Card Reveals ──
  const gridSelectors = [
    '.ai-grid > .ai-card',
    '.skills-grid > .skill-card',
    '.projects-grid > .project-card',
    '.recognition-grid > .award-card',
    '.testimonials-grid > .testimonial-card',
    '.leadership-grid > .leadership-card',
    '.rating-strip > .year-card',
    '.performance-grid > .performance-card',
    '.metrics-grid > .metric-card',
  ];

  for (const selector of gridSelectors) {
    const nodes = document.querySelectorAll(selector);
    nodes.forEach((el, idx) => {
      el.classList.add('ra-stagger-item');
      el.style.setProperty('--stagger', String(idx));
    });
  }

  // ── 3. Animated "Impact at a Glance" Counters ──
  const metricsSection = document.getElementById('metrics');
  if (metricsSection && !reducedMotion) {
    const metricEls = [...metricsSection.querySelectorAll('.metric-accent')];
    const parsedMetrics = metricEls
      .map((el) => {
        const raw = el.textContent.trim();
        const match = raw.match(/^(\d+)(.*)$/);
        if (!match) return null;
        return {
          el,
          target: Number.parseInt(match[1], 10),
          suffix: match[2],
        };
      })
      .filter(Boolean);

    let animated = false;
    const ioMetrics = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || animated) continue;
          animated = true;
          ioMetrics.disconnect();

          const duration = 1050;
          const start = performance.now();

          function tick(now) {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            for (const item of parsedMetrics) {
              const current = Math.round(item.target * eased);
              item.el.textContent = `${current}${item.suffix}`;
            }
            if (progress < 1) {
              requestAnimationFrame(tick);
            } else {
              for (const item of parsedMetrics) {
                item.el.textContent = `${item.target}${item.suffix}`;
              }
            }
          }

          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.2 }
    );
    ioMetrics.observe(metricsSection);
  }

  // ── 4. Keyboard Accessibility for Clickable Proof/Review Cards ──
  document.querySelectorAll('.award-thumb, .year-card, .quote-card').forEach((card) => {
    if (!card.hasAttribute('tabindex')) card.setAttribute('tabindex', '0');
    if (!card.hasAttribute('role')) card.setAttribute('role', 'button');
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });
})();
