// Hero da Home: as linhas do título sobem, o peso das palavras cresce (fonte variável),
// as pílulas com fotografia abrem no meio do texto, o resto entra e o fio desenha-se.
// Corre quando o loader termina.

import { $, $$ } from "../lib/dom.js";
import { gsap, SplitText, withMotion, onReady } from "../lib/motion.js";
import { armWeight } from "../global/weight-text.js";

const EXPO = "expo.out";

export function initHero() {
  const hero = $("[data-hero]");
  if (!hero) return;

  withMotion(() => {
    const title = $("[data-hero-title]", hero);
    const lines = $$(".hero_line", hero);
    const thread = $("[data-hero-line]", hero);
    const length = thread ? thread.getTotalLength() : 0;

    // O título não reage ao cursor enquanto a intro corre.
    title.setAttribute("data-wt-busy", "");

    const tl = gsap.timeline({ paused: true, delay: 0.05, defaults: { ease: EXPO } });
    tl.from(lines, { yPercent: 112, duration: 1.5, stagger: 0.1 }, 0);

    // O peso e a largura das pílulas não têm equivalente em transform: é o texto que abre espaço.
    if (SplitText) {
      const words = SplitText.create(lines, { type: "words" });
      tl.fromTo(words.words, { fontWeight: 100 }, { fontWeight: 300, duration: 1.4, stagger: 0.09, ease: "power3.out" }, 0.15).add(() => words.revert());
    }
    tl.from($$("[data-hero-fade]", hero), { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08 }, 0.35)
      .from(
        $$("[data-pill]", hero),
        { width: 0, marginLeft: 0, marginRight: 0, duration: 1.3, stagger: 0.15, ease: "expo.inOut", clearProps: "width,marginLeft,marginRight" },
        0.7,
      )
      .from($$("[data-pill] img", hero), { scale: 1.6, duration: 1.6, stagger: 0.15, clearProps: "transform" }, 0.75)
      .from($$(".hero_chip", hero), { y: 16, autoAlpha: 0, duration: 0.8, stagger: 0.04 }, 0.9);
    if (thread) tl.fromTo(thread, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 2.4, ease: "power2.inOut" }, 0.6);
    tl.add(() => {
      title.removeAttribute("data-wt-busy");
      armWeight(title);
    });

    onReady(() => tl.play());
    return () => title.removeAttribute("data-wt-busy");
  });
}
