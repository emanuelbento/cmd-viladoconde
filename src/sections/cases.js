// Casos clínicos: cartões da listagem e página de cada caso
// (comparador antes e depois, percurso por etapas, bloco "seguinte").

import { $, $$, pageSlug } from "../lib/dom.js";
import { gsap, ScrollTrigger, motionOK, withMotion, SCRUB } from "../lib/motion.js";

/* ---------- Listagem: visual de cada cartão ---------- */

export function initCaseCards() {
  $$(".case_card").forEach((card) => {
    const visual = card.querySelector("[data-case-visual]");
    if (!visual) return;
    const format = (card.querySelector(".case_formato") || {}).textContent || "";
    if (/antes/i.test(format)) {
      visual.classList.add("is-ba");
      visual.innerHTML = "<div>Antes</div><div>Depois</div>";
      return;
    }
    const tags = $$(".case_tags .tag", card).map((t) => t.textContent.trim());
    visual.classList.add("is-path");
    visual.innerHTML =
      '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M-10,150 C60,150 90,50 150,50 C210,50 240,150 310,150"/></svg>' +
      tags.map((t) => `<span class="case_node"><i></i>${t}</span>`).join("");
  });
}

/* ---------- Página do caso ---------- */

export function initCaseDetail() {
  const nameEl = $("[data-case-name]");
  if (!nameEl) return;
  const slug = pageSlug();
  const name = nameEl.textContent.trim();
  $$("span[data-bind=name]").forEach((s) => (s.textContent = name));

  const isBeforeAfter = /antes/i.test(($("[data-case-formato]") || {}).textContent || "");

  // As etapas vêm de uma lista com todos os casos: ficam só as deste.
  $$("[data-case-path-holder] [data-slug]").forEach((el) => {
    if (el.getAttribute("data-slug") !== slug) el.closest(".w-dyn-item").remove();
  });
  const steps = $$("[data-case-path-holder] .path_step");
  steps.forEach((step, i) => {
    const dot = $(".path_dot", step);
    if (dot) dot.textContent = i + 1;
  });
  if (isBeforeAfter || !steps.length) $("[data-case-path]")?.remove();
  if (!isBeforeAfter) $("[data-case-ba]")?.remove();

  const story = $("[data-case-story] .w-richtext");
  if (!story || story.classList.contains("w-dyn-bind-empty") || !story.textContent.trim()) $("[data-case-story]")?.remove();

  markNextItem(slug, 2);
}

/** No bloco "Seguinte", mostra o item a seguir ao atual (dá a volta no fim). */
export function markNextItem(slug, minItems = 1) {
  const items = $$(".espd_next .w-dyn-item");
  if (items.length < minItems) return;
  const index = items.findIndex((i) => {
    const a = i.querySelector("[data-slug]");
    return a && a.getAttribute("data-slug") === slug;
  });
  items[(index + 1) % items.length].classList.add("is-next");
}

/* ---------- Percurso do caso: cada etapa acende ao entrar ---------- */

export function initPathSteps() {
  const steps = $$(".path_step");
  steps.forEach((step) => {
    if (!ScrollTrigger) return step.classList.add("is-on");
    ScrollTrigger.create({ trigger: step, start: "top 72%", once: true, onEnter: () => step.classList.add("is-on") });
  });
}

/* ---------- Comparador antes e depois ---------- */

export function initBeforeAfter() {
  $$("[data-ba]").forEach((slider) => {
    const position = () => parseFloat(slider.style.getPropertyValue("--pos")) || parseFloat(getComputedStyle(slider).getPropertyValue("--pos")) || 0;
    const setPosition = (value) => {
      const v = Math.min(100, Math.max(0, value));
      slider.style.setProperty("--pos", v + "%");
      const rounded = Math.round(v);
      slider.setAttribute("aria-valuenow", String(rounded));
      slider.setAttribute("aria-valuetext", rounded + "% depois");
    };

    slider.tabIndex = 0;
    slider.setAttribute("role", "slider");
    slider.setAttribute("aria-label", "Comparar antes e depois");
    slider.setAttribute("aria-valuemin", "0");
    slider.setAttribute("aria-valuemax", "100");

    const fromPointer = (x) => {
      const r = slider.getBoundingClientRect();
      setPosition(((x - r.left) / r.width) * 100);
    };
    let dragging = false;
    slider.addEventListener("pointerdown", (e) => {
      dragging = true;
      slider.setPointerCapture(e.pointerId);
      fromPointer(e.clientX);
    });
    slider.addEventListener("pointermove", (e) => dragging && fromPointer(e.clientX));
    slider.addEventListener("pointerup", () => (dragging = false));
    slider.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      setPosition((position() || 50) + (e.key === "ArrowLeft" ? -5 : 5));
    });

    // Ao entrar no ecrã, a divisória desliza do início até ao meio.
    if (motionOK() && ScrollTrigger) {
      const state = { v: 0 };
      setPosition(0);
      ScrollTrigger.create({
        trigger: slider,
        start: "top 70%",
        once: true,
        onEnter: () => gsap.to(state, { v: 50, duration: 1.6, ease: "expo.inOut", onUpdate: () => setPosition(state.v) }),
      });
    } else setPosition(position() || 50);
  });
}

/* ---------- Percursos (bloco pex2): a linha enche com o scroll e cada ponto acende quando ela lá chega ---------- */

export function initJourneys() {
  $$("[data-pex2]").forEach((section) => {
    const fill = $(".pex2_fill", section);
    const track = $(".pex2_track", section);
    const steps = $$(".pex2_step", section);
    const list = $(".pex2_steps", section);
    if (!list || !steps.length) return;

    const dotY = (step) => {
      const dot = getComputedStyle(step, "::before");
      return step.offsetTop + (parseFloat(dot.top) || 7) + (parseFloat(dot.height) || 14) / 2;
    };
    let ys = [];
    const measure = () => {
      ys = steps.map(dotY);
      if (!track) return;
      track.style.top = ys[0] + "px";
      track.style.bottom = Math.max(0, list.offsetHeight - ys[ys.length - 1]) + "px";
    };
    measure();

    if (!motionOK() || !ScrollTrigger) {
      if (fill) fill.style.transform = "none";
      return steps.forEach((s) => s.classList.add("is-on"));
    }

    withMotion(() => {
      let entered = false;
      let progress = 0;
      const span = () => Math.max(1, ys[ys.length - 1] - ys[0]);
      const light = () => {
        const reach = ys[0] + progress * span();
        steps.forEach((s, i) => s.classList.toggle("is-on", i === 0 ? entered : ys[i] <= reach + 1));
      };
      ScrollTrigger.create({
        trigger: list,
        start: "top 85%",
        onEnter: () => ((entered = true), light()),
        onLeaveBack: () => ((entered = false), light()),
      });
      gsap.fromTo(
        fill,
        { scaleY: 0, transformOrigin: "top" },
        {
          scaleY: 1,
          ease: "none",
          onUpdate() {
            progress = this.progress();
            light();
          },
          scrollTrigger: {
            trigger: list,
            start: () => `top+=${ys[0]} center`,
            end: () => `top+=${ys[ys.length - 1]} center`,
            scrub: SCRUB,
            onRefreshInit: measure,
          },
        },
      );
      gsap.from(steps, { y: 24, autoAlpha: 0, duration: 1, stagger: 0.12, ease: "expo.out", scrollTrigger: { trigger: list, start: "top 85%", once: true } });
    });

    let width = list.offsetWidth;
    let timer = 0;
    new ResizeObserver(() => {
      if (list.offsetWidth === width) return;
      width = list.offsetWidth;
      clearTimeout(timer);
      timer = setTimeout(() => {
        measure();
        ScrollTrigger.refresh();
      }, 150);
    }).observe(list);
  });
}
