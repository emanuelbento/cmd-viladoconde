// "Aberto agora · fecha às 19h" e o dia de hoje destacado na tabela de horário.

import { $$, dateKey, MONTHS } from "../lib/dom.js";
import { closureReason, hoursFor, isClosed, lisbonNow, onHoursUpdate } from "../data/hours.js";

const WEEKDAYS_LOWER = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const clock = (minutes) => `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, "0") : ""}`;

function computeStatus() {
  const { date, minutes } = lisbonNow();
  const today = hoursFor(date);
  const current = today.find(([from, to]) => minutes >= from && minutes < to);
  if (current) return { open: true, text: "Aberto agora", sub: `fecha às ${clock(current[1])}` };

  const later = today.find(([from]) => from > minutes);
  if (later) return { open: false, text: "Fechado", sub: `abre às ${clock(later[0])}` };

  const d = new Date(date);
  for (let i = 1; i <= 120; i++) {
    d.setDate(d.getDate() + 1);
    const slots = hoursFor(d);
    if (!slots.length) continue;
    const when = i === 1 ? "amanhã" : i < 7 ? WEEKDAYS_LOWER[d.getDay()] : `a ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
    return { open: false, text: "Fechado", sub: `abre ${when} às ${clock(slots[0][0])}` };
  }
  return { open: false, text: "Fechado", sub: "" };
}

function render() {
  const status = computeStatus();
  const { date } = lisbonNow();
  const key = dateKey(date);
  const reason = closureReason(key);
  if (reason && !status.open) status.sub = reason + (status.sub ? " · " + status.sub : "");

  $$("[data-open-status]").forEach((el) => {
    el.classList.toggle("is-open", status.open);
    el.innerHTML = `<span class="status-pill_dot" aria-hidden="true"></span><span>${status.text}</span>${status.sub ? `<span class="status-pill_sub">· ${status.sub}</span>` : ""}`;
  });

  const todayIndex = isClosed(key) ? 0 : date.getDay();
  $$("[data-hours] [data-days]").forEach((row) => row.classList.toggle("is-today", row.dataset.days.split(",").map(Number).includes(todayIndex)));
}

export function initOpenStatus() {
  render();
  setInterval(render, 60 * 1000);
  onHoursUpdate(render);
}
