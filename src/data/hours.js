// Horário do centro, feriados e encerramentos excecionais.
// Feriados nacionais calculados para qualquer ano (incluindo Sexta-feira Santa e Corpo de Deus)
// e o feriado municipal de Vila do Conde (24 de junho, São João).
// Os encerramentos excecionais vêm da coleção Encerramentos do CMS, listada na página /estado-horario:
// a clínica cria um item (motivo e dias), publica, e o site passa a mostrar "Fechado · motivo".

import { dateKey, pad2 } from "../lib/dom.js";

/** Horas de abertura por dia da semana (0 = domingo), em minutos desde a meia-noite. */
export const OPENING_HOURS = {
  0: [],
  1: [[570, 720], [870, 1140]],
  2: [[570, 720], [870, 1140]],
  3: [[570, 720], [870, 1140]],
  4: [[570, 720], [870, 1140]],
  5: [[570, 720], [870, 1140]],
  6: [[570, 780]],
};

const FIXED_HOLIDAYS = ["01-01", "04-25", "05-01", "06-10", "06-24", "08-15", "10-05", "11-01", "12-01", "12-08", "12-25"];

function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 12);
}

const holidayCache = {};
function holidays(year) {
  if (holidayCache[year]) return holidayCache[year];
  const set = new Set(FIXED_HOLIDAYS.map((md) => `${year}-${md}`));
  const e = easter(year);
  // Sexta-feira Santa, Páscoa e Corpo de Deus
  [-2, 0, 60].forEach((offset) => {
    const d = new Date(e);
    d.setDate(d.getDate() + offset);
    set.add(dateKey(d));
  });
  return (holidayCache[year] = set);
}

export const isHoliday = (key) => holidays(+key.slice(0, 4)).has(key);

/* Datas do CMS: aceita ISO (convertido para o dia em Lisboa) ou texto ("November 11, 2026", "11/11/2026"). */
const LISBON_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });

export function toKey(value) {
  const v = (value || "").trim();
  if (!v) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
    const d = new Date(v);
    return isNaN(d) ? null : LISBON_DAY.format(d);
  }
  const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
  const d = new Date(v);
  return isNaN(d) ? null : dateKey(d);
}

let closures = [];
const listeners = [];

export function closureReason(key) {
  for (const c of closures) if (key >= c.from && key <= c.to) return c.reason || "encerramento excecional";
  return null;
}

export const isClosed = (key) => isHoliday(key) || !!closureReason(key);

export const onHoursUpdate = (fn) => listeners.push(fn);

/** Agora, em Lisboa: o dia (ao meio-dia, para evitar saltos de fuso) e os minutos desde a meia-noite. */
export function lisbonNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  return { date: new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00`), minutes: +parts.hour * 60 + +parts.minute };
}

/** Intervalos de abertura de um dia concreto (vazio se for feriado ou encerramento). */
export const hoursFor = (date) => (isClosed(dateKey(date)) ? [] : OPENING_HOURS[date.getDay()]);

const CACHE_KEY = "cmd-closures";
const CACHE_TTL = 5 * 60 * 1000;

function apply(list) {
  closures = list;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (error) {
      console.error("cmd: horário", error);
    }
  });
}

export function loadClosures() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached && Date.now() - cached.t < CACHE_TTL) closures = cached.list;
  } catch {
    /* sem sessionStorage */
  }
  fetch("/estado-horario", { credentials: "omit" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((html) => {
      if (!html) return;
      const doc = new DOMParser().parseFromString(html, "text/html");
      const list = [...doc.querySelectorAll("[data-closures] [data-from]")]
        .map((el) => {
          const from = toKey(el.getAttribute("data-from"));
          if (!from) return null;
          const to = toKey(el.getAttribute("data-to")) || from;
          return { from, to: to < from ? from : to, reason: (el.getAttribute("data-reason") || "").trim() };
        })
        .filter(Boolean);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), list }));
      } catch {
        /* sem sessionStorage */
      }
      apply(list);
    })
    .catch(() => {});
}
