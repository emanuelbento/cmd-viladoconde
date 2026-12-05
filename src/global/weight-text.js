// Títulos em Black Mango: o peso da letra cresce à volta do cursor (fonte variável).
// As letras só são divididas quando o cursor entra no título e voltam ao texto original quando assentam.

import { $$ } from "../lib/dom.js";
import { gsap, SplitText, motionOK, finePointer } from "../lib/motion.js";

const HEADINGS =
  ".heading-style-display,.heading-style-display-1,.heading-style-h1,.heading-style-h2,.heading-style-h3,.cta_title,.case_title,.esp_title,.espd_title,.team_name,.team-card_name,.cases-index_title,.next_link-title,.cased_title,.signature_name,.percursos_title,.faq_title,.manifesto_title";
const EXCLUDED = "[data-hero],[data-book-drawer],form,[data-cookie],[data-loader]";
const MAX_WEIGHT = 760;

const enabled = () => finePointer && motionOK() && !!SplitText;

/** Marca um elemento para reagir ao cursor. */
export const armWeight = (el) => el && el.setAttribute("data-wt", "");

/** Procura títulos novos (por exemplo depois de conteúdo carregado) e marca-os. */
export function armHeadings() {
  if (!enabled()) return;
  $$(HEADINGS).forEach((el) => {
    if (el.hasAttribute("data-wt") || el.closest(EXCLUDED)) return;
    if (/BlackMango/i.test(getComputedStyle(el).fontFamily)) armWeight(el);
  });
}

export function initWeightText() {
  if (!enabled()) return;

  const state = { current: null, mx: 0, my: 0, items: new Map() };

  const prepare = (el) => {
    let item = state.items.get(el);
    if (item && item.chars.length && item.chars[0].el.isConnected) return item;
    const style = getComputedStyle(el);
    const base = parseFloat(style.fontWeight) || 300;
    const size = parseFloat(style.fontSize) || 40;
    const lines = el.querySelectorAll(".hero_line, .split-line, [data-wt-line]");
    const split = SplitText.create(lines.length ? lines : el, {
      type: lines.length ? "words,chars" : "lines,words,chars",
      linesClass: "wt_ln",
      charsClass: "wt_ch",
    });
    item = { split, base, radius: Math.max(90, 2.1 * size), chars: split.chars.map((c) => ({ el: c, w: base, x: 0, y: 0 })) };
    state.items.set(el, item);
    return item;
  };

  // Lê as posições de uma vez, fora do ticker.
  const measure = (item) =>
    item.chars.forEach((c) => {
      const r = c.el.getBoundingClientRect();
      c.x = r.left + r.width / 2;
      c.y = r.top + r.height / 2;
    });

  $$(".signature_name, .percursos_title, [data-wt-auto]").forEach(armWeight);
  armHeadings();
  addEventListener("load", armHeadings);

  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      state.mx = e.clientX;
      state.my = e.clientY;
      const el = e.target.closest && e.target.closest("[data-wt]:not([data-wt-busy])");
      if (el === state.current) return;
      state.current = el;
      if (el) measure(prepare(el));
    },
    { passive: true },
  );
  addEventListener(
    "scroll",
    () => {
      const item = state.current && state.items.get(state.current);
      if (item) measure(item);
    },
    { passive: true },
  );

  gsap.ticker.add(() => {
    state.items.forEach((item, el) => {
      if (!el.isConnected || !item.chars.length || !item.chars[0].el.isConnected) {
        state.items.delete(el);
        return;
      }
      const active = state.current === el;
      let settled = true;
      item.chars.forEach((c) => {
        const dist = active ? Math.hypot(state.mx - c.x, 1.3 * (state.my - c.y)) : 1e9;
        const target = item.base + Math.min(330, MAX_WEIGHT - item.base) * Math.max(0, 1 - dist / item.radius) ** 1.5;
        c.w += 0.14 * (target - c.w);
        if (Math.abs(c.w - item.base) > 0.6) settled = false;
        c.el.style.fontWeight = Math.round(c.w);
      });
      if (!active && settled) {
        item.split.revert();
        state.items.delete(el);
      }
    });
  });
}
