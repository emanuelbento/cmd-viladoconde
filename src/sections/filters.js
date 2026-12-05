// Filtros de escolha múltipla (Equipa e Casos clínicos), com contagem e "Limpar",
// e "Ver mais casos" (6 de cada vez, respeitando os filtros).
// No mobile os filtros são uma linha deslizável que chega até ao último.

import { $, $$, esc, topLevelItems } from "../lib/dom.js";
import { gsap, motionOK, requestRefresh } from "../lib/motion.js";

const PAGE_SIZE = 6;
const listeners = [];
const onFilterChange = (fn) => listeners.push(fn);

export function initFilters() {
  $$("[data-filter]").forEach((original) => {
    if (original.closest("[data-cases-index]")) return;
    const tagSelector = original.dataset.filter === "cases" ? ".case_tags .tag" : ".team_esp";
    const items = topLevelItems(document).filter((i) => i.querySelector(tagSelector) && !i.closest("[data-cases-index],[data-others]"));
    if (!items.length) return;

    const keysOf = (item) => [...new Set($$(tagSelector, item).map((t) => t.textContent.trim()).filter(Boolean))];
    const counts = new Map();
    items.forEach((item) => keysOf(item).forEach((k) => counts.set(k, (counts.get(k) || 0) + 1)));

    // Grupo limpo, sem nada preso aos botões do Designer.
    const bar = original.cloneNode(false);
    original.replaceWith(bar);
    if (counts.size < 2) return bar.remove();

    const button = (key, label, n, pressed) =>
      `<button type="button" class="filter_btn" data-k="${esc(key)}" aria-pressed="${pressed}">${esc(label)}<sup>${n}</sup></button>`;
    bar.innerHTML =
      button("*", "Todos", items.length, true) +
      [...counts]
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => button(k, k, n, false))
        .join("") +
      '<button type="button" class="filter_clear" hidden>Limpar</button>';
    bar.setAttribute("aria-label", (bar.getAttribute("aria-label") || "Filtrar") + ", pode escolher várias");

    // Linha deslizável: o Lenis não apanha o gesto horizontal e o esbatimento sai no fim.
    bar.setAttribute("data-lenis-prevent", "");
    const markEnd = () => bar.classList.toggle("is-end", bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 4);
    bar.addEventListener("scroll", markEnd, { passive: true });
    addEventListener("resize", markEnd);
    requestAnimationFrame(markEnd);

    const active = new Set();
    const buttons = $$(".filter_btn", bar);
    const clear = $(".filter_clear", bar);

    const apply = () => {
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === "*" ? active.size === 0 : active.has(b.dataset.k))));
      clear.hidden = active.size < 2;
      const visible = items.filter((item) => !active.size || keysOf(item).some((k) => active.has(k)));
      const swap = () => {
        items.forEach((item) => (item.style.display = visible.includes(item) ? "" : "none"));
        listeners.forEach((fn) => fn());
        if (motionOK())
          gsap.fromTo(
            visible.filter((i) => !i.classList.contains("is-more-hidden")),
            { y: 24, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.04, ease: "expo.out", clearProps: "transform,opacity,visibility" },
          );
        requestRefresh();
      };
      if (!motionOK()) return swap();
      gsap.to(
        items.filter((i) => i.style.display !== "none"),
        { autoAlpha: 0, y: -8, duration: 0.22, onComplete: swap },
      );
    };

    bar.addEventListener("click", (e) => {
      if (e.target.closest(".filter_clear")) {
        active.clear();
        return apply();
      }
      const b = e.target.closest(".filter_btn");
      if (!b) return;
      const k = b.dataset.k;
      if (k === "*") {
        if (!active.size) return;
        active.clear();
      } else if (active.has(k)) active.delete(k);
      else active.add(k);
      apply();
    });

    // ?area=Nome chega já filtrado (por exemplo, a partir da página de uma especialidade).
    const area = new URLSearchParams(location.search).get("area");
    if (area) {
      const key = [...counts.keys()].find((k) => k.toLowerCase() === area.toLowerCase());
      if (key) {
        active.add(key);
        apply();
      }
    }
  });

  initMoreCases();
}

/* "Ver mais casos" na página Casos clínicos. */
function initMoreCases() {
  const wrap = $(".cases_grid-wrap");
  if (!wrap) return;
  const items = topLevelItems(wrap);
  if (items.length <= PAGE_SIZE) return;

  let shown = PAGE_SIZE;
  const box = document.createElement("div");
  box.className = "cases_more";
  box.innerHTML = '<button type="button" class="button is-secondary" data-cases-more>Ver mais casos</button>';
  wrap.after(box);

  const isVisible = (i) => i.style.display !== "none";
  const apply = () => {
    const visible = items.filter(isVisible);
    items.forEach((i) => i.classList.remove("is-more-hidden"));
    visible.forEach((i, n) => n >= shown && i.classList.add("is-more-hidden"));
    box.hidden = visible.length <= shown;
    requestRefresh();
  };

  $("button", box).addEventListener("click", () => {
    const before = items.filter((i) => isVisible(i) && !i.classList.contains("is-more-hidden")).length;
    shown += PAGE_SIZE;
    apply();
    const fresh = items.filter((i) => isVisible(i) && !i.classList.contains("is-more-hidden")).slice(before);
    if (motionOK())
      gsap.fromTo(fresh, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.05, ease: "expo.out", clearProps: "transform,opacity,visibility" });
    const link = fresh[0] && fresh[0].querySelector("a");
    link && link.focus({ preventScroll: true });
  });

  // Ao mudar de filtro volta aos primeiros 6.
  onFilterChange(() => {
    shown = PAGE_SIZE;
    apply();
  });
  apply();
}
