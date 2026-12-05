// Galeria em cascata: o slide ativo abre ao centro, os vizinhos ficam em tiras.
// Avança sozinha (a linha é o temporizador), arrasta-se com o rato ou o dedo, setas e teclado.

import { $, $$, pad2, ARROW_SVG } from "../lib/dom.js";
import { gsap, motionOK } from "../lib/motion.js";

// [largura máxima do ecrã, fração do ativo, fração das tiras]
const BREAKPOINTS = [
  [479, 0.76, 0.08],
  [767, 0.7, 0.09],
  [991, 0.62, 0.1],
  [1e9, 0.56, 0.12],
];
const GAP = 8;
const SLIDE_DURATION = 5.5;

export function initCascadeGalleries() {
  $$("[data-cslider]").forEach(initGallery);
}

function initGallery(viewport) {
  const slides = $$("[data-cs-slide]", viewport);
  const n = slides.length;
  if (n < 2 || !gsap) return;

  // As imagens estão recortadas: o lazy load não as vê a tempo.
  $$("img", viewport).forEach((img) => {
    img.loading = "eager";
    img.decoding = "async";
  });

  let active = 0;
  let width = 0;
  const centers = {};
  const widths = {};

  const measure = () => {
    const vw = viewport.offsetWidth;
    const bp = BREAKPOINTS.find((b) => innerWidth <= b[0]);
    const activeW = vw * bp[1];
    const stripW = vw * bp[2];
    const farW = Math.max(0, (vw - activeW - 2 * stripW - 4 * GAP) / 2);
    width = activeW;
    let x = (vw - (activeW + 2 * stripW + 2 * farW + 4 * GAP)) / 2;
    [[-2, farW], [-1, stripW], [0, activeW], [1, stripW], [2, farW]].forEach(([k, w]) => {
      centers[k] = x + w / 2;
      widths[k] = w;
      x += w + GAP;
    });
    centers[-3] = centers[-2] - farW - GAP;
    widths[-3] = farW;
    centers[3] = centers[2] + farW + GAP;
    widths[3] = farW;
    slides.forEach((s) => (s.style.width = width + "px"));
  };

  // Cada slide tem a largura do ativo; a máscara (--clip) mostra só a tira que lhe cabe.
  const propsAt = (offset) => {
    const c = Math.max(-3, Math.min(3, offset));
    return { x: centers[c] - width / 2, xPercent: 0, "--clip": Math.max(0, (width - widths[c]) / 2), zIndex: 10 - Math.abs(c) };
  };

  // A navegação existe no Designer (.cs_nav a seguir à galeria); só é criada aqui se faltar.
  let nav = viewport.parentElement.querySelector(".cs_nav");
  if (!nav) {
    nav = document.createElement("div");
    nav.className = "cs_nav";
    nav.innerHTML = `<span class="cs_count" aria-live="polite"></span><span class="cs_line"><i></i></span><span class="cs_btns"><button type="button" class="cs_btn is-prev" aria-label="Fotografia anterior">${ARROW_SVG}</button><button type="button" class="cs_btn" aria-label="Fotografia seguinte">${ARROW_SVG}</button></span>`;
    viewport.after(nav);
  }
  const counter = $(".cs_count", nav);
  const line = $(".cs_line", nav);
  $$("[data-drag-progress]").forEach((p) => p.parentElement.classList.add("cs_hide"));

  viewport.setAttribute("aria-roledescription", "carousel");
  slides.forEach((s, i) => {
    s.setAttribute("aria-roledescription", "slide");
    s.setAttribute("aria-label", `${i + 1} de ${n}`);
  });

  const offsetOf = (i) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };
  const previous = slides.map(() => null);
  const timer = { t: 0 };
  let timerTween = null;
  let inView = false;
  let hovering = false;

  const paintTimer = () => line && line.style.setProperty("--p", (active + timer.t) / n);

  const layout = (animate) => {
    slides.forEach((slide, i) => {
      const o = offsetOf(i);
      const props = propsAt(o);
      // Um slide que dá a volta salta para a ponta antes de entrar, para não atravessar a galeria.
      if (animate && motionOK() && previous[i] !== null && Math.abs(o - previous[i]) > 2) gsap.set(slide, propsAt(o > 0 ? 3 : -3));
      previous[i] = o;
      slide.dataset.status = o === 0 ? "active" : "inactive";
      slide.setAttribute("aria-hidden", String(o !== 0));
      if (animate && motionOK()) gsap.to(slide, { ...props, duration: 1.05, ease: "expo.inOut", overwrite: true });
      else gsap.set(slide, props);
    });
    if (counter) counter.textContent = pad2(active + 1) + " / " + pad2(n);
  };

  const restartTimer = () => {
    timerTween && timerTween.kill();
    timer.t = 0;
    paintTimer();
    if (!motionOK() || !inView || hovering) return;
    timerTween = gsap.to(timer, { t: 1, duration: SLIDE_DURATION, ease: "none", onUpdate: paintTimer, onComplete: () => go(active + 1) });
  };
  const resumeTimer = () => (timerTween ? timerTween.resume() : restartTimer());

  const go = (i) => {
    i = ((i % n) + n) % n;
    if (i !== active) {
      active = i;
      layout(true);
    }
    restartTimer();
  };

  measure();
  layout(false);
  paintTimer();

  const prevBtn = $(".cs_btn.is-prev", nav);
  const nextBtn = $(".cs_btn:not(.is-prev)", nav);
  prevBtn && prevBtn.addEventListener("click", () => go(active - 1));
  nextBtn && nextBtn.addEventListener("click", () => go(active + 1));
  addEventListener("keydown", (e) => {
    const r = viewport.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    if (e.key === "ArrowRight") go(active + 1);
    if (e.key === "ArrowLeft") go(active - 1);
  });

  // Arrastar: o conjunto segue o dedo e decide ao largar.
  let drag = null;
  let moved = false;
  viewport.style.touchAction = "pan-y";
  viewport.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button) return;
      drag = { x: e.clientX, y: e.clientY, horizontal: null };
      moved = false;
      timerTween && timerTween.pause();
    },
    { passive: true },
  );
  const settle = () => {
    viewport.classList.remove("is-drag");
    gsap.to(slides, { xPercent: 0, duration: 0.6, ease: "power3.out" });
  };
  addEventListener("pointercancel", () => {
    if (!drag) return;
    drag = null;
    settle();
    resumeTimer();
  });
  addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (drag.horizontal === null && Math.abs(dx) + Math.abs(dy) > 6) drag.horizontal = Math.abs(dx) > Math.abs(dy);
      if (!drag.horizontal) return;
      moved = true;
      viewport.classList.add("is-drag");
      gsap.to(slides, { xPercent: (dx / width) * 18, duration: 0.3, ease: "power3.out", overwrite: "auto" });
    },
    { passive: true },
  );
  addEventListener("pointerup", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const horizontal = drag.horizontal;
    drag = null;
    settle();
    if (horizontal && Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1));
    else resumeTimer();
  });
  slides.forEach((slide, i) =>
    slide.addEventListener("click", (e) => {
      if (moved) return e.preventDefault();
      go(i);
    }),
  );

  viewport.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    hovering = true;
    timerTween && timerTween.pause();
  });
  viewport.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    hovering = false;
    resumeTimer();
  });
  new IntersectionObserver(
    (entries) => {
      inView = entries[0].isIntersecting;
      if (inView) resumeTimer();
      else timerTween && timerTween.pause();
    },
    { threshold: 0.3 },
  ).observe(viewport);

  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      measure();
      layout(false);
    }, 120);
  });
}
