// Atalhos de DOM partilhados por todos os módulos.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const pad2 = (n) => String(n).padStart(2, "0");

/** Data local em formato AAAA-MM-DD. */
export const dateKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** Último segmento do caminho, que nas páginas do CMS é o slug do item. */
export const pageSlug = () => location.pathname.split("/").filter(Boolean).pop() || "";

/** Lê HTML de outra página do site e devolve-o como documento. */
export const fetchDoc = (path) =>
  fetch(path, { credentials: "omit" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((html) => new DOMParser().parseFromString(html, "text/html"));

/** Itens de uma Collection List, sem os itens de listas aninhadas. */
export const topLevelItems = (root) =>
  $$(".w-dyn-item", root).filter((i) => !(i.parentElement && i.parentElement.closest(".w-dyn-item")));

export const ARROW_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const CLINIC = {
  phone: "+351252616388",
  phoneLabel: "252 616 388",
  whatsapp: "351961114199",
  mapsUrl: "https://maps.app.goo.gl/CfhKzB3EZk4C8iot9",
  lngLat: [-8.7462626, 41.3587916],
  street: "Rua dos Benguiados, 225",
  postalCode: "4480-794",
  city: "Vila do Conde",
};
