// Percursos da Home: até 3 casos com várias especialidades, em separadores.
// Cada percurso mostra as etapas numa linha que se desenha; as etapas acendem quando a linha lá chega.

import { $, $$, pad2, esc } from "../lib/dom.js";
import { gsap, ScrollTrigger, motionOK, whenNear } from "../lib/motion.js";

const MAX_JOURNEYS = 3;

export function initHomeJourneys() {
  const root = $("[data-pex]");
  if (root) whenNear(root, () => setup(root));
}

function setup(root) {
  // Só percursos com etapas, no máximo 3.
  $$(".percursos_item", root).forEach((item) => !$$(".percursos_step", item).length && item.remove());
  $$(".percursos_item", root)
    .slice(MAX_JOURNEYS)
    .forEach((item) => item.remove());
  const items = $$(".percursos_item", root);
  if (!items.length) return;

  const tabs = $("[data-pex-tabs]", root);
  let current = 0;

  items.forEach((item, i) => {
    const panel = $(".percursos_panel", item);
    const title = $(".percursos_title", item).textContent.trim();
    panel.id = "pex-panel-" + i;
    panel.setAttribute("aria-labelledby", "pex-tab-" + i);
    panel.tabIndex = 0;

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "percursos_tab";
    tab.setAttribute("role", "tab");
    tab.id = "pex-tab-" + i;
    tab.setAttribute("aria-controls", panel.id);
    tab.dataset.pex = i;
    tab.innerHTML = `<span>${pad2(i + 1)}</span>${esc(title)}`;
    tabs.appendChild(tab);

    const steps = $$(".percursos_step", item);
    $("[data-pex-timeline]", item).style.setProperty("--n", steps.length || 1);
    if (steps.length) steps[steps.length - 1].classList.add("is-last");

    const specialties = [...new Set(steps.map((s) => $(".percursos_esp", s).textContent.trim()).filter(Boolean))];
    $("[data-pex-tags]", item).innerHTML = specialties.map((t) => `<span class="tag is-dark">${esc(t)}</span>`).join("");
    const count = $("[data-pex-count]", item);
    if (count && steps.length) count.textContent = `· ${steps.length} etapas · ${specialties.length} especialidade${specialties.length === 1 ? "" : "s"}`;
  });
  root.setAttribute("data-pex-ready", "");

  const play = (i, immediately) => {
    const item = items[i];
    const line = $("[data-pex-line]", item);
    const steps = $$(".percursos_step", item);
    const shown = "inset(0% 0% 0% 0%)";
    const hidden = innerWidth < 768 ? "inset(0% 0% 100% 0%)" : "inset(0% 100% 0% 0%)";
    steps.forEach((s) => s.classList.remove("is-on"));
    if (!motionOK()) {
      line.style.clipPath = shown;
      return steps.forEach((s) => s.classList.add("is-on"));
    }
    const lineDuration = 0.6 * steps.length;
    const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
    tl.from($$(".percursos_info-main > *, .percursos_info-side > *", item), { y: 24, autoAlpha: 0, duration: 0.8, stagger: 0.05 }, 0).fromTo(
      line,
      { clipPath: hidden },
      { clipPath: shown, duration: lineDuration, ease: "none" },
      0.2,
    );
    steps.forEach((step, k) => {
      const at = 0.2 + (steps.length > 1 ? (k / (steps.length - 1)) * lineDuration : 0);
      tl.from(step, { y: 22, autoAlpha: 0, duration: 0.8 }, at - 0.15).add(() => step.classList.add("is-on"), at);
    });
    if (immediately) tl.play();
    else ScrollTrigger.create({ trigger: item, start: "top 75%", once: true, onEnter: () => tl.play() });
  };

  const select = (i, immediately) => {
    current = i;
    $$("[data-pex]", tabs).forEach((tab) => {
      const selected = +tab.dataset.pex === i;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    items.forEach((item, k) => item.classList.toggle("is-active", k === i));
    play(i, immediately);
  };

  tabs.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-pex]");
    if (tab && +tab.dataset.pex !== current) select(+tab.dataset.pex, true);
  });
  tabs.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const n = items.length;
    const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (current + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
    select(next, true);
    $(`[data-pex="${next}"]`, tabs).focus();
  });
  select(0, false);
}
