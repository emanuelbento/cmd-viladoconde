// GSAP, ScrollTrigger e Lenis: registo, preferências de movimento, scroll suave e refresh.
// Regras seguidas: plugins registados uma vez, reduced motion via gsap.matchMedia,
// ScrollTrigger.refresh só quando o layout muda (agrupado), triggers ordenados pela posição na página.

export const gsap = window.gsap || null;
export const ScrollTrigger = window.ScrollTrigger || null;
export const SplitText = window.SplitText || null;
export const Flip = window.Flip || null;

if (gsap) gsap.registerPlugin(...[ScrollTrigger, SplitText, Flip].filter(Boolean));
if (ScrollTrigger) ScrollTrigger.config({ ignoreMobileResize: true });

const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");

/** O movimento é permitido agora (lido sempre na hora, para seguir mudanças nas definições do sistema). */
export const motionOK = () => !!gsap && !reduceQuery.matches;

/** Rato ou trackpad: hover real. */
export const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

export const isPhone = () => matchMedia("(max-width: 767px)").matches;

/**
 * Scrub preso ao scroll. O Lenis já suaviza o scroll; um scrub numérico por cima
 * acrescenta um segundo atraso e as animações ficam a arrastar atrás da página.
 */
export const SCRUB = true;

export const MQ = {
  motion: "(prefers-reduced-motion: no-preference)",
  desktop: "(min-width: 992px)",
  belowDesktop: "(max-width: 991px)",
};

/**
 * Corre `setup` só quando o movimento é permitido, através de gsap.matchMedia.
 * Tudo o que for criado lá dentro é revertido sozinho se a pessoa ativar "reduzir movimento".
 */
export function withMotion(setup, scope) {
  if (!gsap) return null;
  const mm = gsap.matchMedia(scope);
  mm.add(MQ.motion, setup);
  return mm;
}

/* ---------- Scroll suave ---------- */

let lenis = null;
export const getLenis = () => lenis;

export function initSmoothScroll() {
  if (!motionOK() || !window.Lenis || !ScrollTrigger) return;
  lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // A altura da página muda com imagens, fontes e conteúdo do CMS: o Lenis tem de acompanhar.
  let lastHeight = 0;
  let timer = 0;
  const syncHeight = () => {
    const h = document.documentElement.scrollHeight;
    if (Math.abs(h - lastHeight) > 2) {
      lastHeight = h;
      lenis.resize();
    }
  };
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(syncHeight, 80);
  }).observe(document.body);
  ScrollTrigger.addEventListener("refresh", () => {
    lastHeight = 0;
    syncHeight();
  });
}

export const stopScroll = () => lenis && lenis.stop();
export const startScroll = () => lenis && lenis.start();

export function scrollToElement(el, offset = -110, duration) {
  if (lenis) lenis.scrollTo(el, { offset, duration });
  else el.scrollIntoView({ behavior: "smooth" });
}

/* ---------- Refresh ---------- */

let refreshTimer = 0;

/**
 * Pede um ScrollTrigger.refresh. Pedidos próximos juntam-se num só (cada refresh mede a página inteira).
 * Antes de medir, os triggers são ordenados pela posição na página: há secções que nascem tarde.
 */
export function requestRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    // Um refresh mede a página inteira: a meio de um gesto de scroll dá um solavanco.
    // Os triggers novos já se medem sozinhos ao nascer, por isso este pode esperar pela pausa.
    if (lenis && lenis.isScrolling) return requestRefresh();
    if (lenis) lenis.resize();
    if (!ScrollTrigger) return;
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }, 150);
}

/* ---------- Página pronta (loader ou cortina terminados) ---------- */

let ready = false;
const readyCallbacks = [];

export const isReady = () => ready;

export function onReady(fn) {
  if (ready) fn();
  else readyCallbacks.push(fn);
}

export function markReady() {
  if (ready) return;
  ready = true;
  readyCallbacks.splice(0).forEach((fn) => fn());
  requestRefresh();
}

/* ---------- Arranque preguiçoso ---------- */

/** Corre `fn` uma vez, quando `el` se aproxima do ecrã. */
export function whenNear(el, fn, rootMargin = "100% 0px") {
  if (!el) return;
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fn();
      requestRefresh();
    },
    { rootMargin },
  );
  io.observe(el);
}
