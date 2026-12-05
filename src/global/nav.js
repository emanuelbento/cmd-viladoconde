// Navbar: estado ao fazer scroll, menu mobile, mega menu das especialidades e versão escura sobre fundos escuros.

import { $, $$ } from "../lib/dom.js";
import { gsap, motionOK, finePointer, stopScroll, startScroll } from "../lib/motion.js";

const EXPO = "expo.out";

export function initNav() {
  const nav = $("[data-nav]");
  const mobileBar = $("[data-mbar]");
  if (!nav && !mobileBar) return;

  initScrollState(nav, mobileBar);
  if (!nav) return;
  initMenu(nav);
  initMegaMenu(nav);
  initDarkDetection(nav);
}

/* Esconde a navbar a descer (só abaixo do desktop) e mostra a barra de marcação mobile depois do primeiro ecrã. */
function initScrollState(nav, mobileBar) {
  let lastY = scrollY;
  const update = () => {
    const y = scrollY;
    const down = y > lastY + 2;
    const up = y < lastY - 2;
    if (nav) {
      nav.classList.toggle("is-scrolled", y > 10);
      if (down && y > 240 && !nav.classList.contains("is-open") && innerWidth < 992) nav.classList.add("is-hidden");
      if (up || y < 240) nav.classList.remove("is-hidden");
    }
    if (mobileBar) mobileBar.classList.toggle("is-visible", y > 480);
    lastY = y;
  };
  addEventListener("scroll", update, { passive: true });
  update();
}

/* ---------- Menu mobile ---------- */

let setMenu = () => {};
export const closeMenu = () => setMenu(false);

function initMenu(nav) {
  const menu = $("[data-menu]");
  const button = $("[data-menu-btn]");
  if (!menu || !button) return;

  setMenu = (open) => {
    if (open === nav.classList.contains("is-open")) return;
    nav.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    menu.setAttribute("aria-hidden", String(!open));
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (open) {
      nav.classList.remove("is-hidden");
      stopScroll();
    } else startScroll();

    if (!motionOK()) {
      menu.style.visibility = open ? "visible" : "hidden";
      menu.style.clipPath = open ? "none" : "";
      return;
    }
    gsap.killTweensOf(menu);
    if (open) {
      gsap
        .timeline()
        .set(menu, { visibility: "visible" })
        .to(menu, { clipPath: "inset(0 0 0% 0)", duration: 0.9, ease: "expo.inOut" })
        .fromTo($$(".menu_link", menu), { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.9, stagger: 0.05, ease: EXPO }, 0.35);
    } else {
      gsap.to(menu, { clipPath: "inset(0 0 100% 0)", duration: 0.8, ease: "expo.inOut", onComplete: () => gsap.set(menu, { visibility: "hidden" }) });
    }
  };

  button.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("is-open")) {
      setMenu(false);
      button.focus();
    }
  });
  addEventListener("resize", () => {
    if (innerWidth >= 992) setMenu(false);
  });
}

/* ---------- Mega menu (desktop com rato) ---------- */

function initMegaMenu(nav) {
  const mega = $("[data-mega]");
  const trigger = $("[data-mega-trigger]");
  if (!mega || !trigger || !finePointer) return;

  const links = $$(".nav_mega-link", mega);
  const thumbs = links.map((l) => $(".nav_mega-thumb", l));
  const big = $(".nav_mega-visual img", mega);
  const items = $$(".nav_mega-intro > *, .nav_mega-link, .nav_mega-visual", mega);
  let open = false;
  let timer = 0;
  let tl = null;

  const show = () => {
    clearTimeout(timer);
    if (open) return;
    open = true;
    nav.classList.add("is-mega");
    trigger.classList.add("is-mega-open");
    trigger.setAttribute("aria-expanded", "true");
    if (!motionOK()) {
      mega.style.clipPath = "none";
      return;
    }
    tl && tl.kill();
    tl = gsap
      .timeline({ defaults: { ease: EXPO } })
      .fromTo(mega, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.75 })
      .fromTo(items, { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.025 }, 0.08);
  };

  const hide = (now) => {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        if (!open) return;
        open = false;
        trigger.classList.remove("is-mega-open");
        trigger.setAttribute("aria-expanded", "false");
        if (!motionOK()) {
          nav.classList.remove("is-mega");
          mega.style.clipPath = "";
          return;
        }
        tl && tl.kill();
        tl = gsap
          .timeline({ onComplete: () => nav.classList.remove("is-mega") })
          .to(mega, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.5, ease: "expo.inOut" });
      },
      now ? 0 : 160,
    );
  };

  trigger.setAttribute("aria-haspopup", "true");
  trigger.setAttribute("aria-expanded", "false");
  trigger.addEventListener("pointerenter", show);
  trigger.addEventListener("focus", show);
  [trigger, mega].forEach((el) =>
    el.addEventListener("pointerleave", (e) => {
      const to = e.relatedTarget;
      if (to && (mega.contains(to) || trigger.contains(to))) return;
      hide();
    }),
  );
  mega.addEventListener("pointerenter", () => clearTimeout(timer));
  $$(".nav_link", nav).forEach((l) => l !== trigger && l.addEventListener("pointerenter", () => hide(true)));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !open) return;
    const returnFocus = mega.contains(document.activeElement);
    hide(true);
    if (returnFocus) trigger.focus();
  });
  document.addEventListener("focusin", (e) => {
    if (open && !mega.contains(e.target) && !trigger.contains(e.target)) hide(true);
  });
  addEventListener("scroll", () => open && hide(true), { passive: true });

  // A imagem grande acompanha a especialidade em hover.
  if (!big) return;
  links.forEach((link, i) =>
    link.addEventListener("pointerenter", () => {
      const thumb = thumbs[i];
      if (!thumb || !thumb.getAttribute("src") || big.getAttribute("src") === thumb.getAttribute("src")) return;
      const holder = big.parentElement;
      const next = big.cloneNode();
      next.src = thumb.currentSrc || thumb.src;
      next.removeAttribute("srcset");
      next.removeAttribute("sizes");
      holder.appendChild(next);
      const dropOld = () => $$(".nav_mega-img", holder).slice(0, -1).forEach((x) => x.remove());
      if (!motionOK()) return dropOld();
      gsap.fromTo(
        next,
        { clipPath: "inset(100% 0% 0% 0%)", scale: 1.08 },
        { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 0.8, ease: EXPO, onComplete: dropOld },
      );
    }),
  );
}

/* ---------- Versão escura sobre secções escuras ---------- */

function luminance(color) {
  const m = color.match(/[\d.]+/g);
  if (!m) return null;
  const alpha = m[3] === undefined ? 1 : +m[3];
  if (alpha < 0.5) return null;
  const [r, g, b] = m.slice(0, 3).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function initDarkDetection(nav) {
  const backgroundAt = (x, y) => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (nav.contains(el)) continue;
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const l = luminance(getComputedStyle(n).backgroundColor);
        if (l !== null) return l;
      }
      return 1;
    }
    return 1;
  };
  let frame = 0;
  const check = () => {
    frame = 0;
    if (nav.classList.contains("is-open") || nav.classList.contains("is-mega")) {
      nav.classList.remove("is-dark");
      return;
    }
    const y = nav.getBoundingClientRect().bottom - 2;
    const l = Math.min(backgroundAt(innerWidth * 0.25, y), backgroundAt(innerWidth * 0.75, y));
    nav.classList.toggle("is-dark", l < 0.18);
  };
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(check);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  addEventListener("load", queue);
  new MutationObserver(queue).observe(nav, { attributes: true, attributeFilter: ["class"] });
  queue();
}
