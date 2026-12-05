// Passo 2 da marcação: calendário mensal e períodos.
// Dois meses, domingo e feriados fechados, sábado só de manhã.
// Profissionais com agenda "Por datas": o calendário abre só os dias publicados em Datas de consulta.
// Sem datas abertas, o passo passa a lista de espera: a pessoa escolhe o período e a clínica liga.

import { $, esc, dateKey, MONTHS, WEEKDAYS } from "../lib/dom.js";
import { gsap, motionOK } from "../lib/motion.js";
import { isClosed } from "../data/hours.js";
import { agenda, openDates } from "../data/agenda.js";

const icon = (d) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const noon = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

export function createCalendar(form) {
  const box = $("[data-opt-date]", form);
  let monthOffset = 0;
  let selected = null;
  let lastKey = "";
  let mode = { m: "fixa" };

  /** Que agenda se aplica à escolha atual: horário fixo do centro, só datas publicadas, ou lista de espera. */
  function resolveMode() {
    if (!agenda.profs || !agenda.profs.length) return { m: "fixa" };
    const espInput = form.querySelector('input[name="Especialidade"]:checked');
    const esp = espInput ? espInput.dataset.slug : "";
    const profInput = form.querySelector('input[name="Profissional"]:checked');
    const profSlug = profInput && profInput.dataset.slug;

    let list;
    if (profSlug) {
      const p = agenda.profs.find((x) => x.slug === profSlug);
      if (!p || !p.datas) return { m: "fixa" };
      list = [p];
    } else {
      list = agenda.profs.filter((p) => p.esp === esp);
      if (!list.length || !list.every((p) => p.datas)) return { m: "fixa" };
    }

    const today = noon();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const min = dateKey(tomorrow);
    const max = dateKey(new Date(today.getFullYear(), today.getMonth() + 2, 0, 12));
    const slots = new Map();
    openDates().forEach((d) => {
      if (d.date < min || d.date > max || !list.some((p) => p.slug === d.prof)) return;
      const o = slots.get(d.date) || { manha: false, tarde: false };
      o.manha = o.manha || d.manha;
      o.tarde = o.tarde || d.tarde;
      slots.set(d.date, o);
    });
    return { m: slots.size ? "datas" : "espera", slots, who: list.length === 1 ? list[0].nome : "A equipa desta área", key: profSlug || esp };
  }

  /** Ativa ou desativa manhã e tarde conforme o dia escolhido. */
  function applyPeriods() {
    const day = box.querySelector('input[name="Dia"]:checked');
    const morning = $("#per-manha", form);
    const afternoon = $("#per-tarde", form);
    const morningLabel = $("[data-per-manha]", form);
    const afternoonLabel = $("[data-per-tarde]", form);
    if (!afternoon) return;
    const disable = (input, off) => {
      if (!input) return;
      input.disabled = off;
      if (off && input.checked) input.checked = false;
    };

    if (mode.m === "espera") {
      disable(morning, false);
      disable(afternoon, false);
      if (morningLabel) morningLabel.textContent = "Prefere de manhã";
      if (afternoonLabel) afternoonLabel.textContent = "Prefere à tarde";
      return;
    }
    const value = day && day.value;
    const saturday = !!value && value !== "espera" && new Date(value + "T12:00:00").getDay() === 6;
    if (mode.m === "datas" && value && mode.slots.has(value)) {
      const o = mode.slots.get(value);
      disable(morning, !o.manha);
      disable(afternoon, !o.tarde);
      if (morningLabel) morningLabel.textContent = o.manha ? (saturday ? "9h30 às 13h" : "9h30 às 12h") : "Sem consulta de manhã";
      if (afternoonLabel) afternoonLabel.textContent = o.tarde ? "14h30 às 19h" : "Sem consulta à tarde";
      return;
    }
    disable(morning, false);
    disable(afternoon, saturday);
    if (morningLabel) morningLabel.textContent = saturday ? "9h30 às 13h" : "9h30 às 12h";
    if (afternoonLabel) afternoonLabel.textContent = saturday ? "Encerrado ao sábado" : "14h30 às 19h";
  }

  function render(direction = 0) {
    mode = resolveMode();
    const today = noon();
    const min = new Date(today);
    min.setDate(min.getDate() + 1);

    // Mudou a especialidade ou o profissional: recomeça no primeiro mês com datas.
    const key = mode.m + ":" + (mode.key || "");
    if (key !== lastKey) {
      lastKey = key;
      selected = null;
      if (mode.m === "datas") {
        const first = [...mode.slots.keys()].sort()[0];
        monthOffset = (+first.slice(0, 4) - today.getFullYear()) * 12 + (+first.slice(5, 7) - 1 - today.getMonth());
      } else monthOffset = 0;
    }

    if (mode.m === "espera") {
      box.innerHTML = `<div class="cal_head" hidden></div><div class="cal_wait" role="status"><input type="radio" name="Dia" data-name="Dia" id="d-espera" value="espera" checked hidden><p class="cal_wait-title">Ainda sem datas abertas</p><p class="cal_wait-text">${esc(mode.who)} vem ao centro em dias combinados e ainda não há datas publicadas. Escolha o período que prefere e deixe o seu contacto: ligamos assim que houver uma data.</p></div>`;
      applyPeriods();
      if (motionOK()) gsap.from($(".cal_wait", box), { y: 12, autoAlpha: 0, duration: 0.6, ease: "expo.out", clearProps: "all" });
      return;
    }

    monthOffset = Math.max(0, Math.min(1, monthOffset));
    const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1, 12);
    const year = first.getFullYear();
    const month = first.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    const todayKey = dateKey(today);

    let cells = '<span class="cal_pad" aria-hidden="true"></span>'.repeat(lead);
    for (let d = 1; d <= days; d++) {
      const date = new Date(year, month, d, 12);
      const k = dateKey(date);
      const weekday = date.getDay();
      let closed;
      let disabled;
      let label;
      let extra = "";
      if (mode.m === "datas") {
        const slot = mode.slots.get(k);
        disabled = !slot || date < min;
        closed = !slot && (weekday === 0 || isClosed(k));
        if (slot && !disabled) extra = " is-slot";
        const period = slot && slot.manha && !slot.tarde ? " de manhã" : slot && slot.tarde && !slot.manha ? " à tarde" : "";
        label = `${WEEKDAYS[weekday]}, ${d} de ${MONTHS[month]}${slot && !disabled ? `, com consulta${period}` : ", sem consulta"}`;
      } else {
        closed = weekday === 0 || isClosed(k);
        disabled = closed || date < min;
        label = `${WEEKDAYS[weekday]}, ${d} de ${MONTHS[month]}${closed ? ", encerrado" : weekday === 6 ? ", só de manhã" : ""}`;
      }
      const saturdayMark = mode.m !== "datas" && weekday === 6 && !disabled ? "<i></i>" : "";
      cells += `<label class="choice${closed ? " is-closed" : ""}${extra}${todayKey === k ? " is-today" : ""}"><input type="radio" name="Dia" data-name="Dia" id="d-${k}" value="${k}" aria-label="${label}"${selected === k ? " checked" : ""}${disabled ? " disabled" : ""}><span><b>${d}</b>${saturdayMark}</span></label>`;
    }

    const legend =
      mode.m === "datas"
        ? `<span><i class="is-slot"></i>Dias com consulta: ${esc(mode.who)}</span>`
        : '<span><i></i>Sábado: só de manhã</span><span><i class="is-closed"></i>Domingo e feriados: encerrado</span>';

    box.innerHTML = `<div class="cal_head"><div class="cal_month" aria-live="polite">${MONTHS[month]} ${year}</div><div class="cal_navs"><button type="button" class="cal_nav" data-cal="-1" aria-label="Mês anterior"${monthOffset <= 0 ? " disabled" : ""}>${icon("M19 12H5M11 6l-6 6 6 6")}</button><button type="button" class="cal_nav" data-cal="1" aria-label="Mês seguinte"${monthOffset >= 1 ? " disabled" : ""}>${icon("M5 12h14M13 6l6 6-6 6")}</button></div></div><div class="cal_week" aria-hidden="true"><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span><span>Dom</span></div><div class="cal_grid${mode.m === "datas" ? " is-dates" : ""}" role="radiogroup" aria-label="Dia da consulta">${cells}</div><div class="cal_legend">${legend}</div>`;
    applyPeriods();
    if (direction && motionOK()) gsap.from($(".cal_grid", box), { x: 24 * direction, autoAlpha: 0, duration: 0.5, ease: "expo.out", clearProps: "all" });
  }

  box.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-cal]");
    if (!nav || nav.disabled) return;
    e.preventDefault();
    monthOffset += +nav.dataset.cal;
    render(+nav.dataset.cal);
  });
  box.addEventListener("change", (e) => {
    if (e.target.name !== "Dia") return;
    selected = e.target.value;
    applyPeriods();
  });

  const isRendered = () => !!$(".cal_head", box);

  return {
    render,
    applyPeriods,
    /** Volta a desenhar só se o passo já estiver visível (dados novos de agenda ou encerramentos). */
    refresh: () => isRendered() && render(),
  };
}
