// Equipa na Home: cartões num arco que roda. Setas, pontos, teclado e arrastar com inércia.
// A lista é duplicada para o arco parecer infinito; a cópia fica escondida dos leitores de ecrã.

import { $, $$, pad2, esc } from "../lib/dom.js";
import { gsap, motionOK, whenNear } from "../lib/motion.js";

export function initTeamArc() {
  const root = $("[data-rad]");
  if (root && gsap) whenNear(root, () => setup(root));
}

function setup(root) {
  const list = $(".team-arc_list", root);
  const originals = list ? $$(".team-arc_item", list) : [];
  const count = originals.length;
  if (!count) return;

  originals.forEach((item) => {
    const copy = item.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    $$("a", copy).forEach((a) => (a.tabIndex = -1));
    list.appendChild(copy);
  });
  const items = $$(".team-arc_item", list);
  const total = items.length;
  items.forEach((item, i) => (item.dataset.i = i));

  const dots = $("[data-rad-dots]", root);
  const counter = $("[data-rad-count]", root);
  dots.innerHTML = originals.map((item, i) => `<button type="button" aria-label="Ver ${esc(($(".team-card_name", item) || {}).textContent || "")}" data-rad-go="${i}"></button>`).join("");

  // A posição do arco vive num objeto invisível: o GSAP anima-o e a rotação dos cartões lê-o.
  const position = { x: 0 };
  const stepWidth = () => 0.92 * items[0].offsetWidth;
  const index = () => Math.round(-position.x / stepWidth());
  let lastShown = -1;
  let dragged = false;

  const render = () => {
    const at = -position.x / stepWidth();
    const angle = parseFloat(getComputedStyle(root).getPropertyValue("--step")) || 15;
    items.forEach((item, i) => {
      let offset = i - at;
      offset -= Math.round(offset / total) * total;
      gsap.set(item, { rotation: offset * angle });
      item.classList.toggle("is-active", Math.abs(offset) < 0.5);
    });
    const shown = ((Math.round(at) % count) + count) % count;
    if (shown === lastShown) return;
    lastShown = shown;
    $$("button", dots).forEach((b, i) => b.setAttribute("aria-current", String(i === shown)));
    counter.textContent = `${pad2(shown + 1)} / ${pad2(count)}`;
  };

  let settle = null;
  const goTo = (i) => {
    settle && settle.kill();
    settle = gsap.to(position, { x: -i * stepWidth(), duration: motionOK() ? 1 : 0, ease: "expo.out", onUpdate: render });
  };

  $("[data-rad-prev]", root).addEventListener("click", (e) => {
    e.preventDefault();
    goTo(index() - 1);
  });
  $("[data-rad-next]", root).addEventListener("click", (e) => {
    e.preventDefault();
    goTo(index() + 1);
  });
  dots.addEventListener("click", (e) => {
    const dot = e.target.closest("[data-rad-go]");
    if (!dot) return;
    const now = index();
    let delta = +dot.dataset.radGo - (((now % count) + count) % count);
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    goTo(now + delta);
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") e.preventDefault(), goTo(index() + 1);
    if (e.key === "ArrowLeft") e.preventDefault(), goTo(index() - 1);
  });

  // Clicar num cartão que não está à frente traz esse cartão para a frente em vez de abrir o perfil.
  list.addEventListener(
    "click",
    (e) => {
      const link = e.target.closest("a");
      if (!link) return;
      if (dragged) return e.preventDefault();
      const now = index();
      let delta = +link.closest(".team-arc_item").dataset.i - (((now % total) + total) % total);
      delta -= Math.round(delta / total) * total;
      if (delta !== 0) {
        e.preventDefault();
        goTo(now + delta);
      }
    },
    true,
  );

  // Arrastar na horizontal; um gesto vertical deixa a página fazer scroll.
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".team-arc_controls")) return;
    settle && settle.kill();
    drag = { x: e.clientX, y: e.clientY, start: position.x, lastX: e.clientX, lastT: performance.now(), velocity: 0, moved: false, id: e.pointerId, axis: null };
    dragged = false;
  });
  addEventListener(
    "pointermove",
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (drag.axis === "y") return (drag = null);
        drag.moved = dragged = true;
        root.classList.add("is-grabbing");
        try {
          root.setPointerCapture(e.pointerId);
        } catch {
          /* ponteiro já libertado */
        }
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      const dt = Math.max(1, now - drag.lastT);
      drag.velocity = ((e.clientX - drag.lastX) / dt) * 0.8 + 0.2 * drag.velocity;
      drag.lastX = e.clientX;
      drag.lastT = now;
      position.x = drag.start + dx;
      render();
    },
    { passive: false },
  );
  const release = () => {
    if (!drag) return;
    const { moved, velocity } = drag;
    drag = null;
    root.classList.remove("is-grabbing");
    if (!moved) return;
    // Inércia: continua na direção do gesto e encaixa no cartão mais próximo.
    const target = Math.round((position.x + 320 * velocity) / stepWidth()) * stepWidth();
    settle = gsap.to(position, { x: target, duration: motionOK() ? 1 : 0, ease: "expo.out", onUpdate: render });
    setTimeout(() => (dragged = false), 80);
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);
  list.addEventListener("dragstart", (e) => e.preventDefault());

  render();
  addEventListener("resize", () => {
    position.x = -index() * stepWidth();
    render();
  });
}
