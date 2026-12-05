// Loader da primeira visita (só na Home), cortina de entrada e saída entre páginas.
// A cortina desenha os fios da hero num canvas: atravessam o ecrã enquanto a cor de fundo entra em fade.

import { $, $$ } from "../lib/dom.js";
import { gsap, motionOK, markReady, stopScroll, startScroll } from "../lib/motion.js";

const root = document.documentElement;
const CORAL = [234, 111, 78];

/* ---------- Monograma: o símbolo da navbar é copiado para o loader, a cortina e a gaveta ---------- */
export function cloneBrandMono() {
  const source = $(".nav_logo svg") || $("[data-logo-symbol] svg") || $("svg.logo_symbol");
  if (!source) return null;
  $$("[data-loader-mono], .curtain_mono, .book_head-mono, .book_success-mono").forEach((holder) => {
    if (holder.querySelector("svg")) return;
    const svg = source.cloneNode(true);
    svg.removeAttribute("id");
    svg.setAttribute("aria-hidden", "true");
    holder.appendChild(svg);
  });
  return source;
}

/* ---------- Canvas da cortina ---------- */

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);

function createCurtainPainter(curtain) {
  let canvas = null;
  let ctx = null;
  let base = [243, 234, 228];
  let W = 0;
  let H = 0;

  const setup = () => {
    if (canvas && canvas.isConnected) return;
    canvas = document.createElement("canvas");
    canvas.className = "curtain_cv";
    canvas.setAttribute("aria-hidden", "true");
    curtain.prepend(canvas);
    ctx = canvas.getContext("2d");
    const bg = getComputedStyle(curtain).backgroundColor;
    if (bg && bg !== "rgba(0, 0, 0, 0)") base = (bg.match(/[\d.]+/g) || base).slice(0, 3).map(Number);
  };
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /** dir "in" cobre o ecrã (p de 0 a 1); dir "out" descobre-o. */
  return (dir, p) => {
    setup();
    if (canvas.width !== Math.round(innerWidth * Math.min(devicePixelRatio || 1, 2))) size();
    curtain.style.background = "transparent";
    curtain.style.clipPath = "none";

    const q = dir === "in" ? p : 1 - p;
    const lines = W < 768 ? 9 : 14;
    ctx.clearRect(0, 0, W, H);
    if (q <= 0) {
      if (dir !== "in") curtain.style.background = "";
      return;
    }
    const fill = smooth(clamp01((q - 0.3) / 0.6));
    if (fill > 0) {
      ctx.fillStyle = `rgba(${base[0]},${base[1]},${base[2]},${fill})`;
      ctx.fillRect(0, 0, W, H);
    }
    const lineAlpha = 1 - smooth(clamp01((q - 0.72) / 0.28));
    if (lineAlpha <= 0) return;

    const amp = H * 0.07;
    const mid = (lines - 1) / 2;
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    for (let i = 0; i < lines; i++) {
      const delay = (Math.abs(i - mid) / mid) * 0.18;
      const len = smooth(clamp01((q - delay) / 0.55));
      if (len <= 0) continue;
      const y0 = H * (0.12 + (0.76 * i) / (lines - 1));
      const phase = i * 0.42 + q * 1.6;
      const xa = dir === "in" ? -30 : -30 + (W + 60) * (1 - len);
      const xb = dir === "in" ? -30 + (W + 60) * len : W + 30;
      ctx.strokeStyle = `rgba(${CORAL[0]},${CORAL[1]},${CORAL[2]},${lineAlpha * (0.55 + 0.45 * (1 - Math.abs(i - mid) / mid))})`;
      ctx.beginPath();
      for (let x = xa; x <= xb + 10; x += 10) {
        const xx = Math.min(x, xb);
        const y = y0 + amp * Math.sin((xx / W) * Math.PI * 2 + phase) + amp * 0.35 * Math.sin((xx / W) * Math.PI * 5 - phase * 0.7);
        if (x === xa) ctx.moveTo(xx, y);
        else ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
  };
}

/* ---------- Saída: o clique num link interno fecha a cortina e só depois navega ---------- */

function initLeave(curtain, paint) {
  let leaving = false;
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link || !motionOK() || leaving) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download") || link.closest("[data-book],[data-no-curtain]")) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;

    e.preventDefault();
    leaving = true;
    const state = { p: 0 };
    paint("in", 0); // fundo da cortina transparente antes de a mostrar, para não piscar
    gsap.set(curtain, { visibility: "visible" });
    gsap.to(state, {
      p: 1,
      duration: 1.1,
      ease: "sine.inOut",
      onUpdate: () => paint("in", state.p),
      onComplete: () => {
        location.href = url.href;
      },
    });
  });

  // Voltar atrás com a cache do browser: a página regressa com a cortina fechada.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    leaving = false;
    root.classList.remove("is-entering");
    gsap && gsap.set(curtain, { clearProps: "all" });
  });
}

/* ---------- Entrada ---------- */

const fontsReady = () =>
  Promise.race([document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 2500))]);

function playLoader(loader) {
  const mono = $(".loader_mono", loader);
  const count = $("[data-loader-count]", loader);
  const counter = { v: 0 };
  stopScroll();
  gsap
    .timeline({
      onComplete: () => {
        root.classList.remove("is-loading");
        gsap.set(loader, { clearProps: "all" });
        startScroll();
      },
    })
    .fromTo(mono, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "expo.inOut" })
    .to(counter, { v: 100, duration: 0.9, ease: "expo.inOut", onUpdate: () => (count.textContent = Math.round(counter.v)) }, 0)
    .to(mono, { scale: 0.9, autoAlpha: 0, duration: 0.35, ease: "power2.in" }, "+=.05")
    .to(loader, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.7, ease: "expo.inOut" }, "-=.15")
    .add(markReady, "-=.55");
}

function playEnter(curtain, paint) {
  const state = { p: 0 };
  gsap.set(curtain, { visibility: "visible", clipPath: "none" });
  fontsReady().then(() =>
    requestAnimationFrame(() =>
      gsap
        .timeline({
          onComplete: () => {
            root.classList.remove("is-entering");
            gsap.set(curtain, { clearProps: "all" });
          },
        })
        .to(state, { p: 1, duration: 1.3, ease: "sine.inOut", onUpdate: () => paint("out", state.p) })
        .add(markReady, "-=.6"),
    ),
  );
}

export function initTransitions() {
  const curtain = $("[data-curtain]");
  const loader = $("[data-loader]");
  const paint = curtain ? createCurtainPainter(curtain) : null;

  // O loader só existe na Home: nas outras páginas a primeira visita mostra logo o conteúdo.
  if (location.pathname !== "/") root.classList.remove("is-loading");

  if (curtain) initLeave(curtain, paint);

  if (motionOK() && root.classList.contains("is-loading") && loader) playLoader(loader);
  else if (motionOK() && root.classList.contains("is-entering") && curtain) playEnter(curtain, paint);
  else {
    root.classList.remove("is-loading", "is-entering");
    fontsReady().then(markReady);
  }
}
