// Parceiros e acordos: grelha em que os nomes vão rodando, um de cada vez.
// Pára quando sai do ecrã ou quando o separador fica em segundo plano.

import { $, $$, esc } from "../lib/dom.js";
import { gsap, ScrollTrigger, motionOK } from "../lib/motion.js";

const columns = () => (innerWidth < 480 ? 2 : innerWidth < 992 ? 3 : 4);
const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);

export function initLogoWalls() {
  $$("[data-logo-wall]").forEach((root) => {
    const sources = $$("[data-lw-item]", root);
    if (!sources.length) return;
    const data = sources
      .map((n) => {
        const img = $("img", n);
        return {
          name: ($("[data-lw-name]", n) || n).textContent.trim(),
          kind: ($("[data-lw-kind]", n) || {}).textContent || "",
          img: (img && img.getAttribute("src")) || "",
        };
      })
      .filter((d) => d.name);

    const list = $("[data-lw-list]", root) || sources[0].parentElement;
    list.hidden = true;
    const wall = document.createElement("div");
    wall.className = "lw";
    list.after(wall);

    const tile = (d) => {
      const el = document.createElement("div");
      el.className = "lw_item";
      el.dataset.name = d.name;
      el.innerHTML =
        (d.kind ? `<span class="lw_kind">${esc(d.kind)}</span>` : "") +
        (d.img && !/placeholder/i.test(d.img) ? `<img src="${esc(d.img)}" alt="${esc(d.name)}" loading="lazy">` : `<span class="lw_name">${esc(d.name)}</span>`);
      return el;
    };

    let tl = null;
    const build = () => {
      tl && tl.kill();
      tl = null;
      wall.innerHTML = "";
      const shuffled = shuffle(data);
      const count = Math.min(data.length, columns() * 2);
      const cells = shuffled.slice(0, count).map((d) => {
        const cell = document.createElement("div");
        cell.className = "lw_cell";
        cell.appendChild(tile(d));
        wall.appendChild(cell);
        return cell;
      });
      const pool = shuffled.slice(count);
      if (!motionOK() || !pool.length) return;

      const order = shuffle(cells.map((_, i) => i));
      let k = 0;
      tl = gsap.timeline({ repeat: -1, repeatDelay: 1.6 }).call(() => {
        const cell = cells[order[k++ % order.length]];
        const outgoing = $(".lw_item", cell);
        const incoming = tile(pool.shift());
        pool.push(data.find((d) => d.name === outgoing.dataset.name));
        cell.appendChild(incoming);
        gsap.fromTo(incoming, { yPercent: 50, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.9, delay: 0.1, ease: "expo.inOut" });
        gsap.to(outgoing, { yPercent: -50, autoAlpha: 0, duration: 0.9, ease: "expo.inOut", onComplete: () => outgoing.remove() });
      });
    };
    build();

    let lastColumns = columns();
    addEventListener("resize", () => {
      if (columns() === lastColumns) return;
      lastColumns = columns();
      build();
    });
    if (ScrollTrigger && motionOK())
      ScrollTrigger.create({ trigger: root, start: "top bottom", end: "bottom top", onToggle: (self) => tl && (self.isActive ? tl.play() : tl.pause()) });
    document.addEventListener("visibilitychange", () => tl && (document.hidden ? tl.pause() : tl.play()));
  });
}
