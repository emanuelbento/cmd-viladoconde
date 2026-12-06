// Efeitos de scroll comuns a várias páginas: títulos que sobem linha a linha, arco no fundo das secções,
// parallax da hero, linha do CTA, manifesto e footer. Tudo dentro de gsap.matchMedia (reduced motion).

import { $, $$ } from "../lib/dom.js";
import { gsap, SplitText, withMotion, SCRUB } from "../lib/motion.js";

const EXPO = "expo.out";

export function initScrollEffects() {
  withMotion(() => {
    initSectionArcs();
    initHeadingReveals();
    initHeroParallax();
    initCtaLine();
    initManifesto();
    initFooter();
  });
}

/* Arco que fecha o fundo da secção à medida que se faz scroll. */
function initSectionArcs() {
  $$("[data-arc]").forEach((arc) => {
    arc.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d=""/></svg>';
    const path = $("path", arc);
    const state = { p: 0 };
    const draw = () => {
      const y = (100 - 200 * (1 - state.p)).toFixed(2);
      path.setAttribute("d", state.p >= 1 ? "" : `M0 101 L0 100 Q50 ${y} 100 100 L100 101 Z`);
    };
    draw();
    gsap.to(state, { p: 1, ease: "none", onUpdate: draw, scrollTrigger: { trigger: arc.parentElement, start: "bottom bottom", end: "bottom 45%", scrub: SCRUB } });
  });
}

/* Títulos: as linhas sobem de dentro de uma máscara. A divisão só acontece perto do ecrã. */
function initHeadingReveals() {
  if (!SplitText) return;
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        reveal(entry.target);
      }),
    { rootMargin: "60% 0px" },
  );
  const reveal = (el) =>
    SplitText.create(el, {
      type: "lines",
      mask: "lines",
      linesClass: "split-line",
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, { yPercent: 108, duration: 1.2, stagger: 0.08, ease: EXPO, scrollTrigger: { trigger: el, start: "top 88%", once: true } }),
    });
  $$("[data-split], main .heading-style-h2, .cta_title").forEach((el) => !el.closest("[data-hero]") && io.observe(el));
}

/* Hero: as linhas do título deslizam em sentidos diferentes e a base sobe e esbate. */
function initHeroParallax() {
  const hero = $("[data-hero]");
  if (!hero) return;
  const scrub = { trigger: hero, start: "top top", end: "bottom top", scrub: SCRUB };
  const masks = $$(".hero_line-mask", hero);
  [-5, 7, -3].forEach((x, i) => masks[i] && gsap.to(masks[i], { xPercent: x, ease: "none", scrollTrigger: scrub }));
  const bottom = $(".hero_bottom", hero);
  if (bottom) gsap.to(bottom, { y: -60, autoAlpha: 0.2, ease: "none", scrollTrigger: { ...scrub, start: "20% top" } });
}

/* CTA: a linha desenha-se com o scroll. */
function initCtaLine() {
  const line = $("[data-cta-line]");
  if (!line) return;
  const length = line.getTotalLength();
  gsap.fromTo(
    line,
    { strokeDasharray: length, strokeDashoffset: length },
    { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: line.closest("section"), start: "top 80%", end: "bottom 75%", scrub: SCRUB } },
  );
}

/* Manifesto: as palavras acendem com o scroll; retratos e rodapé entram. */
function initManifesto() {
  const root = $("[data-manifesto]");
  const text = root && $("[data-manifesto-text]", root);
  if (!text || !SplitText) return;
  SplitText.create(text, {
    type: "words",
    wordsClass: "mw",
    autoSplit: true,
    onSplit: (self) =>
      gsap.fromTo(
        self.words,
        { opacity: 0.5 },
        { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: text, start: "top 82%", end: "bottom 45%", scrub: SCRUB } },
      ),
  });
  gsap.from($$(".manifesto_portrait", root), { scale: 0.6, autoAlpha: 0, duration: 1, stagger: 0.1, ease: EXPO, scrollTrigger: { trigger: root, start: "top 55%", once: true } });
  gsap.from($$(".manifesto_foot > *", root), { y: 20, autoAlpha: 0, duration: 1, stagger: 0.08, ease: EXPO, scrollTrigger: { trigger: ".manifesto_foot", start: "top 90%", once: true } });
}

/* Footer: o logótipo entra e o símbolo sobe devagar enquanto o footer aparece. */
function initFooter() {
  const logo = $(".footer_logo");
  if (logo) gsap.from(logo, { yPercent: 30, autoAlpha: 0, duration: 1.4, ease: EXPO, scrollTrigger: { trigger: logo, start: "top 95%", once: true } });
  const mark = $(".footer_mark");
  if (mark)
    gsap.fromTo(
      mark.querySelector("svg") || mark,
      { yPercent: 18 },
      { yPercent: 0, ease: "none", scrollTrigger: { trigger: mark.closest("footer") || mark.parentElement, start: "top bottom", end: "bottom bottom", scrub: SCRUB } },
    );
}
