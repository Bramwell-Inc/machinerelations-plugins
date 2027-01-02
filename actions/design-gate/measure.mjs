/** Browser-side measurements for the editorial design gate. */

export function measurePage() {
  const overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  const nodes = document.querySelectorAll('*').length;

  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const inlineProseLink = (el) => {
    if (el.tagName !== 'A') return false;
    const p = el.closest('p, li, figcaption, blockquote');
    if (!p) return false;
    const s = getComputedStyle(el);
    return s.display === 'inline' || s.display === 'contents';
  };

  const targets = [];
  const candidates = document.querySelectorAll('a, button, summary, input, select, textarea, [role="button"], [role="tab"], [role="link"]');
  for (const el of candidates) {
    if (!visible(el) || inlineProseLink(el)) continue;
    const r = el.getBoundingClientRect();
    const w = Math.round(r.width * 10) / 10;
    const h = Math.round(r.height * 10) / 10;
    if (w < 44 || h < 44) {
      targets.push({
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 80),
        w,
        h,
      });
    }
  }

  const h1s = [...document.querySelectorAll('h1')].map((h1) => {
    const parts = [...h1.childNodes].map((n) => n.textContent || '');
    let concat = false;
    for (let i = 1; i < parts.length; i += 1) {
      const a = parts[i - 1];
      const b = parts[i];
      if (a && b && /\S$/.test(a) && /^\S/.test(b)) concat = true;
    }
    return { text: (h1.innerText || '').trim(), concat, html: h1.innerHTML.slice(0, 200) };
  });

  const nav = document.querySelector('[data-top-nav], header nav, nav[aria-label="Primary"], header');
  let navLinks = 0;
  if (nav) navLinks = [...nav.querySelectorAll('a')].filter(visible).length;

  return { overflow, nodes, targets, h1s, navLinks, innerWidth: window.innerWidth };
}
