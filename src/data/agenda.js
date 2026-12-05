// Agenda: equipa e datas de consulta vindas do CMS.
// A página /agenda-consultas lista a coleção Equipa (nome, área, tipo de agenda, retrato)
// e a coleção Datas de consulta (profissional, dia ou intervalo, período).
// O formulário de marcação usa isto para mostrar os profissionais e, para quem vem
// em dias marcados, abrir só esses dias no calendário.

import { dateKey } from "../lib/dom.js";
import { isClosed, toKey } from "./hours.js";

export const agenda = { profs: null, dates: [], loaded: false };

const listeners = [];
export const onAgendaUpdate = (fn) => listeners.push(fn);

/** Datas em que o centro está aberto: sem domingos, feriados e encerramentos; sábado só de manhã. */
export function openDates() {
  return agenda.dates
    .map((d) => {
      const weekday = new Date(d.date + "T12:00:00").getDay();
      if (weekday === 0 || isClosed(d.date)) return null;
      const o = { ...d };
      if (weekday === 6) o.tarde = false;
      return o.manha || o.tarde ? o : null;
    })
    .filter(Boolean);
}

const CACHE_KEY = "cmd-agenda";
const CACHE_TTL = 5 * 60 * 1000;
const MAX_RANGE_DAYS = 92;

function apply(data) {
  agenda.profs = data.profs;
  agenda.dates = data.dates;
  agenda.loaded = true;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (error) {
      console.error("cmd: agenda", error);
    }
  });
}

const nextDay = (key) => {
  const d = new Date(key + "T12:00:00");
  d.setDate(d.getDate() + 1);
  return dateKey(d);
};

function parse(doc) {
  const profs = [...doc.querySelectorAll("[data-agenda-team] [data-prof-slug]")]
    .map((el) => {
      const attr = (n) => (el.getAttribute(n) || "").trim();
      const img = el.querySelector("img");
      const src = (img && img.getAttribute("src")) || "";
      return {
        slug: attr("data-prof-slug"),
        nome: attr("data-prof-nome"),
        esp: attr("data-prof-esp"),
        area: attr("data-prof-area"),
        datas: /datas/i.test(attr("data-prof-agenda")),
        img: src && !/placeholder|\.svg$/i.test(src) ? src : "",
      };
    })
    .filter((p) => p.slug && p.nome && !/a confirmar/i.test(p.nome));

  // Cada entrada é um dia, ou um intervalo (Dia até Até ao dia) com o mesmo período.
  const dates = [];
  doc.querySelectorAll("[data-agenda-dates] [data-date]").forEach((el) => {
    const start = toKey(el.getAttribute("data-date"));
    if (!start) return;
    let end = toKey(el.getAttribute("data-date-end")) || start;
    if (end < start) end = start;
    const period = (el.getAttribute("data-periodo") || "").toLowerCase();
    const prof = (el.getAttribute("data-prof") || "").trim();
    for (let d = start, n = 0; d <= end && n < MAX_RANGE_DAYS; d = nextDay(d), n++) {
      dates.push({ date: d, prof, manha: !/tarde/.test(period), tarde: !/manh/.test(period) });
    }
  });
  return { profs, dates };
}

export function loadAgenda() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.t < CACHE_TTL) apply(cached.d);
  } catch {
    /* sem sessionStorage */
  }
  fetch("/agenda-consultas", { credentials: "omit" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((html) => {
      if (!html) return;
      const data = parse(new DOMParser().parseFromString(html, "text/html"));
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: data }));
      } catch {
        /* sem sessionStorage */
      }
      apply(data);
    })
    .catch(() => {});
}
