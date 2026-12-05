// Cursor próprio, botões magnéticos e a seta do "Seguinte" que absorve o cursor. Só com rato.

import { $, $$ } from "../lib/dom.js";
import { gsap, motionOK, finePointer } from "../lib/motion.js";

const INTERACTIVE = 'a,button,input,textarea,select,label,[role="button"],[data-rad]';

/* Rótulos do cursor onde o Designer ainda não os tem. */
const DEFAULT_LABELS = [
  [".case_card", "Ver caso"],
  [".cases-index_row", "Ver caso"],
  [".esp_link", "Explorar"],
  [".others_grid .team_card", "Perfil"],
  ["[data-cslider] [data-cs-slide]", "Ver"],
];

export function addCursorLabels() {
  DEFAULT_LABELS.forEach(([selector, text]) =>
    $$(selector).forEach((el) => el.hasAttribute("data-cursor-text") || el.setAttribute("data-cursor-text", text)),
  );
}

export function initCursor() {
  if (!finePointer || !motionOK()) return;
  initDot();
  initMagnetic();
  initNextArrow();
}

function initDot() {
  const cursor = $("[data-cursor]");
  const label = $("[data-cursor-label]");
  if (!cursor || !label) return;

  const xTo = gsap.quickTo(cursor, "x", { duration: 0.45, ease: "power3" });
  const yTo = gsap.quickTo(cursor, "y", { duration: 0.45, ease: "power3" });
  let x = -100;
  let y = -100;
  let mode = "dot";
  let inside = false;

  // O tamanho do cursor anima por width/height porque o rótulo tem de caber dentro sem deformar.
  const shape = (size, alpha, duration) =>
    gsap.to(cursor, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, autoAlpha: alpha, duration, ease: "expo.out" });

  const update = (target) => {
    const withText = target && target.closest && target.closest("[data-cursor-text]");
    const interactive = !withText && target && target.closest && target.closest(INTERACTIVE);
    const next = withText ? "l:" + withText.dataset.cursorText : interactive ? "hide" : "dot";
    if (next === mode) return;
    mode = next;
    gsap.killTweensOf(label);
    if (withText) {
      label.textContent = withText.dataset.cursorText;
      shape(76, 1, 0.55);
      gsap.to(label, { opacity: 1, duration: 0.3, delay: 0.1 });
    } else {
      gsap.to(label, { opacity: 0, duration: 0.15 });
      if (interactive) shape(14, 0, 0.35);
      else shape(14, inside ? 1 : 0, 0.5);
    }
  };

  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      xTo(x);
      yTo(y);
      if (!inside) {
        inside = true;
        gsap.set(cursor, { x, y });
        if (mode === "dot") gsap.to(cursor, { autoAlpha: 1, duration: 0.3 });
      }
      update(e.target);
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => {
    inside = false;
    mode = "";
    gsap.to(cursor, { autoAlpha: 0, duration: 0.3 });
  });
  addEventListener("scroll", () => inside && update(document.elementFromPoint(x, y)), { passive: true });
  addEventListener("pointerdown", () => gsap.to(cursor, { scale: 0.8, duration: 0.2 }));
  addEventListener("pointerup", () => gsap.to(cursor, { scale: 1, duration: 0.4, ease: "expo.out" }));
}

function initMagnetic() {
  let current = null;
  addEventListener(
    "pointermove",
    (e) => {
      const el = e.target.closest && e.target.closest("[data-magnetic]");
      if (current && current !== el) {
        gsap.to(current, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1,.4)" });
        current = null;
      }
      if (!el) return;
      current = el;
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: 0.22 * (e.clientX - r.left - r.width / 2), y: 0.3 * (e.clientY - r.top - r.height / 2), duration: 0.6, ease: "power3.out" });
    },
    { passive: true },
  );
}

/* "Seguinte": a etiqueta do cursor encolhe para dentro da seta, que enche a coral. */
function initNextArrow() {
  const cursor = $("[data-cursor]");
  $$(".next_arrow").forEach((arrow) => {
    const on = () => {
      arrow.classList.add("is-absorb");
      cursor && cursor.classList.add("is-absorbed");
    };
    const off = () => {
      arrow.classList.remove("is-absorb");
      cursor && cursor.classList.remove("is-absorbed");
    };
    arrow.addEventListener("pointerenter", on);
    arrow.addEventListener("pointerleave", off);
    const link = arrow.closest("a");
    link && link.addEventListener("pointerleave", off);
  });
  addEventListener("pagehide", () => cursor && cursor.classList.remove("is-absorbed"));
}
