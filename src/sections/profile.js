// Página de cada profissional: ligações da especialidade, botão "Marcar com…",
// próximas datas (para quem vem em dias marcados) e "Outros profissionais".

import { $, $$, pageSlug, fetchDoc, MONTHS_SHORT, dateKey } from "../lib/dom.js";
import { gsap, motionOK, requestRefresh } from "../lib/motion.js";
import { agenda, openDates, onAgendaUpdate } from "../data/agenda.js";

export function initProfile() {
  const nameEl = $("[data-med-name]");
  if (!nameEl) return;
  const name = nameEl.textContent.trim();
  $$("span[data-bind=name]").forEach((s) => (s.textContent = name));

  const bookLink = $("[data-med-book]");
  const esp = bookLink ? bookLink.getAttribute("data-book") : "";
  const espLink = $("[data-med-esp-link]");
  if (espLink && esp) espLink.href = "/especialidades/" + esp;

  const bookLabel = $("[data-med-book-label]");
  const title = name.match(/^(Dra?\.)\s+(\S+)/);
  if (bookLabel && title) bookLabel.textContent = `Marcar com ${title[1]} ${title[2]}`;

  initNextDates();
  initOthers(esp);
}

function initNextDates() {
  const facts = $(".med_facts");
  if (!facts) return;
  const slug = pageSlug();

  const render = () => {
    $(".med_fact.is-dates", facts)?.remove();
    const prof = agenda.profs && agenda.profs.find((p) => p.slug === slug);
    if (!prof || !prof.datas) return;

    const tomorrow = new Date();
    tomorrow.setHours(12, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const min = dateKey(tomorrow);
    const byDay = new Map();
    openDates()
      .filter((d) => d.prof === slug && d.date >= min)
      .forEach((d) => {
        const o = byDay.get(d.date) || { date: d.date, manha: false, tarde: false };
        o.manha = o.manha || d.manha;
        o.tarde = o.tarde || d.tarde;
        byDay.set(d.date, o);
      });
    const next = [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 4);

    const row = document.createElement("div");
    row.className = "med_fact is-dates";
    const dates = next.length
      ? next
          .map((d) => {
            const date = new Date(d.date + "T12:00:00");
            const period = d.manha && !d.tarde ? " · manhã" : d.tarde && !d.manha ? " · tarde" : "";
            return `<span>${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}${period}</span>`;
          })
          .join("")
      : '<p class="med_fact-val">Datas a anunciar. Pode pedir para ficar em lista de espera.</p>';
    row.innerHTML = `<div class="med_fact-key">Próximas datas</div><div class="med_dates">${dates}</div>`;
    const first = facts.children[0];
    if (first) first.after(row);
    else facts.appendChild(row);
  };
  if (agenda.loaded) render();
  onAgendaUpdate(render);
}

/* Outros profissionais: primeiro os da mesma área, depois quem tem fotografia. */
function initOthers(esp) {
  const section = $("[data-others]");
  const grid = section && $("[data-others-grid]", section);
  if (!grid) return;
  const slug = pageSlug();
  fetchDoc("/equipa")
    .then((doc) => {
      const score = (card) => (card.dataset.esp === esp ? 2 : 0) + (card.querySelector('img[src]:not([src=""])') ? 1 : 0);
      const cards = $$(".team_card", doc)
        .filter((c) => c.dataset.slug && c.dataset.slug !== slug)
        .sort((a, b) => score(b) - score(a))
        .slice(0, 3);
      if (!cards.length) return section.remove();
      cards.forEach((card) => {
        card.setAttribute("href", (card.dataset.hrefBase || "/equipa/") + card.dataset.slug);
        if (!card.hasAttribute("data-cursor-text")) card.setAttribute("data-cursor-text", "Perfil");
        const cell = document.createElement("div");
        cell.appendChild(document.importNode(card, true));
        grid.appendChild(cell);
      });
      if (motionOK())
        gsap.from(grid.children, { y: 40, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease: "expo.out", clearProps: "all", scrollTrigger: { trigger: grid, start: "top 85%", once: true } });
      requestRefresh();
    })
    .catch(() => section.remove());
}
