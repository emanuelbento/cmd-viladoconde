// "Assinatura" da Home: uma linha liga as especialidades e desenha-se com o scroll.
// Desktop: a secção fixa-se e as especialidades deslizam na horizontal. Abaixo do desktop: scroll normal, linha vertical.
// O traço é uma curva suave (Catmull-Rom convertida em Bézier) que passa pelos pontos de cada especialidade.

import { $, $$, pad2 } from "../lib/dom.js";
import { gsap, ScrollTrigger, motionOK, MQ, whenNear, SCRUB } from "../lib/motion.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const SAMPLES_PER_SEGMENT = 32;

/** Pontos de controlo Bézier do segmento i (curva Catmull-Rom pelos pontos). */
const controls = (pts, i) => {
  const p0 = pts[i - 1] || pts[i];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[i + 2] || p2;
  return [
    [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
    [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6],
  ];
};

const bezier = (a, c1, c2, b, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * b;
};

/** Mede a secção e desenha o caminho. Devolve o que o scroll precisa para avançar a linha. */
function layout(section) {
  const track = $("[data-sig-track]", section);
  const svg = $("[data-sig-svg]", section);
  const path = $("[data-sig-path]", section);
  const base = $("[data-sig-base]", section);
  const end = $("[data-sig-end]", section);
  const box = track.getBoundingClientRect();
  const W = track.scrollWidth;
  const H = track.scrollHeight;
  svg.setAttribute("width", W);
  svg.setAttribute("height", H);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const dots = $$("[data-sig-dot]", section).map((d) => {
    const r = d.getBoundingClientRect();
    return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
  });
  const endBox = end.getBoundingClientRect();
  const horizontal = innerWidth >= 992;
  const hint = $(".signature_hint", section).getBoundingClientRect();
  const lead = $(".signature_lead", section).getBoundingClientRect();

  let points;
  if (horizontal) {
    const sx = hint.right - box.left + 18;
    const sy = hint.top - box.top + hint.height / 2;
    const firstDot = dots.length ? dots[0][0] : sx + 300;
    points = [[sx, sy], [Math.min(Math.max(sx + 60, lead.right - box.left + 40), firstDot - 110), sy], ...dots, [endBox.left - box.left - 38, endBox.top - box.top + 0.55 * endBox.height]];
  } else {
    points = [[dots[0][0], dots[0][1] - 48], ...dots, [dots[dots.length - 1][0], endBox.top - box.top - 30]];
  }

  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [c1, c2] = controls(points, i);
    const p = points[i + 1];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  }
  path.setAttribute("d", d);
  base.setAttribute("d", d);

  let tip = svg.querySelector("[data-sig-tip]");
  if (!tip) {
    tip = document.createElementNS(SVG_NS, "circle");
    tip.setAttribute("data-sig-tip", "");
    tip.setAttribute("r", "5");
    svg.appendChild(tip);
  }
  const last = points[points.length - 1];
  tip.setAttribute("cx", last[0].toFixed(1));
  tip.setAttribute("cy", last[1].toFixed(1));

  const length = path.getTotalLength();
  path.style.strokeDasharray = length;

  // Tabela comprimento → avanço máximo no eixo do scroll, calculada pelas próprias curvas
  // (sem getPointAtLength, que é lento). Escalada para o comprimento real medido pelo browser.
  const samples = [];
  let travelled = 0;
  let [px, py] = points[0];
  let reach = horizontal ? px : py;
  samples.push([0, reach]);
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const [c1, c2] = controls(points, i);
    for (let k = 1; k <= SAMPLES_PER_SEGMENT; k++) {
      const t = k / SAMPLES_PER_SEGMENT;
      const x = bezier(a[0], c1[0], c2[0], b[0], t);
      const y = bezier(a[1], c1[1], c2[1], b[1], t);
      travelled += Math.hypot(x - px, y - py);
      px = x;
      py = y;
      reach = Math.max(reach, horizontal ? x : y);
      samples.push([travelled, reach]);
    }
  }
  const scale = travelled > 0 ? length / travelled : 1;
  const table = samples.map(([len, r]) => [len * scale, r]);

  return { track, path, length, horizontal, W, H, table, end: horizontal ? last[0] : last[1] };
}

/** Comprimento de linha a mostrar para uma frente de avanço X (pesquisa binária na tabela). */
function lengthAt(table, X) {
  let lo = 0;
  let hi = table.length - 1;
  if (X <= table[0][1]) hi = 0;
  else if (X >= table[hi][1]) lo = hi;
  else
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (table[mid][1] < X) lo = mid;
      else hi = mid;
    }
  const a = table[lo];
  const b = table[hi];
  return b[1] > a[1] ? a[0] + ((b[0] - a[0]) * (X - a[1])) / (b[1] - a[1]) : b[0];
}

export function initSignature() {
  const section = $("[data-sig]");
  if (!section) return;
  whenNear(section, () => setup(section));
}

function setup(section) {
  const nodes = $$(".signature_node", section);
  nodes.forEach((node, i) => {
    const num = $("[data-sig-num]", node);
    if (num) num.textContent = pad2(i + 1);
  });

  let geo = layout(section);

  const update = () => {
    const box = geo.track.getBoundingClientRect();
    const progress = geo.horizontal ? Math.min(1, Math.max(0, -box.left / Math.max(1, geo.W - innerWidth))) : 0;
    // A frente da linha anda um pouco à frente do centro do ecrã e chega à ponta no fim.
    const front = geo.horizontal ? innerWidth * (0.62 + 0.38 * progress) : 0.62 * innerHeight;
    const X = front - (geo.horizontal ? box.left : box.top);
    // Lê tudo antes de escrever, para não forçar o layout em cada frame.
    const lit = nodes.map((node) => {
      const r = $("[data-sig-dot]", node).getBoundingClientRect();
      return geo.horizontal ? r.left + r.width / 2 <= front : r.top + r.height / 2 <= front;
    });
    geo.path.style.strokeDashoffset = Math.max(0, geo.length - lengthAt(geo.table, X));
    nodes.forEach((node, i) => node.classList.toggle("is-on", lit[i]));
    section.classList.toggle("is-complete", X >= geo.end - 2);
  };
  const relayout = () => {
    geo = layout(section);
    update();
  };

  if (!motionOK()) {
    geo.path.style.strokeDashoffset = 0;
    nodes.forEach((n) => n.classList.add("is-on"));
    return;
  }

  const mm = gsap.matchMedia();
  mm.add(`${MQ.desktop} and ${MQ.motion}`, () => {
    const track = geo.track;
    const distance = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.to(track, {
      x: () => -distance(),
      ease: "none",
      // O scrub suaviza: a faixa continua a mexer depois do scroll parar, e a linha acompanha.
      onUpdate: update,
      scrollTrigger: {
        trigger: section,
        pin: $("[data-sig-pin]", section),
        start: "top top",
        end: () => "+=" + distance(),
        scrub: SCRUB,
        invalidateOnRefresh: true,
        onUpdate: update,
        onRefresh: relayout,
      },
    });
  });
  mm.add(`${MQ.belowDesktop} and ${MQ.motion}`, () => {
    ScrollTrigger.create({ trigger: geo.track, start: "top bottom", end: "bottom top", onUpdate: update, onRefresh: relayout });
  });
  mm.add(MQ.motion, () => {
    gsap.from($$(".signature_panel.is-intro > *", section), { y: 40, autoAlpha: 0, duration: 1.1, stagger: 0.08, ease: "expo.out", scrollTrigger: { trigger: section, start: "top 70%", once: true } });
  });
  update();
}
