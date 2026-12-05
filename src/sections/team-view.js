// Página Equipa: grelha (por defeito) ou lista, com retrato que segue o cursor na lista.
// Grelha para lista: fotografias e textos saem, a altura desliza, cada linha entra numa varredura.
// Lista para grelha: cada linha sai para a direita, a altura desliza, as fotografias abrem de baixo.

import { $, $$ } from "../lib/dom.js";
import { gsap, motionOK, finePointer, requestRefresh } from "../lib/motion.js";

const ROUND = " round 18px";

export function initTeamView() {
  const holder = $("[data-team-holder]");
  if (!holder) return;
  const grid = $(".team_grid", holder);
  const filter = $("[data-filter=team]") || holder.previousElementSibling;

  const bar = document.createElement("div");
  bar.className = "team_bar";
  if (filter && filter.parentElement === holder.parentElement) {
    filter.before(bar);
    bar.appendChild(filter);
  } else holder.before(bar);

  const toggle = document.createElement("div");
  toggle.className = "vt";
  toggle.setAttribute("role", "group");
  toggle.setAttribute("aria-label", "Ver como");
  toggle.innerHTML =
    '<span class="vt_ind"></span><button type="button" class="vt_btn" data-tv="grid" aria-pressed="true">Grelha</button><button type="button" class="vt_btn" data-tv="list" aria-pressed="false">Lista</button>';
  bar.appendChild(toggle);

  const indicator = $(".vt_ind", toggle);
  const buttons = $$(".vt_btn", toggle);
  const pressed = () => buttons.find((b) => b.getAttribute("aria-pressed") === "true");
  holder.dataset.teamView = "grid";

  const placeIndicator = (btn, animate) => {
    const x = btn.offsetLeft;
    const width = btn.offsetWidth;
    if (gsap && animate && motionOK()) gsap.to(indicator, { x, width, duration: 0.55, ease: "expo.out" });
    else if (gsap) gsap.set(indicator, { x, width });
    else Object.assign(indicator.style, { transform: `translateX(${x}px)`, width: width + "px" });
  };
  placeIndicator(buttons[0]);
  document.fonts && document.fonts.ready.then(() => placeIndicator(pressed()));
  addEventListener("resize", () => placeIndicator(pressed()));

  let tl = null;

  const switchTo = (btn) => {
    const view = btn.dataset.tv;
    if (holder.dataset.teamView === view) return;
    placeIndicator(btn, true);
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    if (!motionOK()) {
      holder.dataset.teamView = view;
      return requestRefresh();
    }

    tl && tl.progress(1).kill();
    const items = [...grid.children].filter((i) => i.style.display !== "none");
    const photos = items.map((i) => $(".team_photo", i)).filter(Boolean);
    const metas = items.flatMap((i) => $$(".team_meta,.team_esp", i));
    gsap.killTweensOf(grid);
    gsap.set(grid, { clearProps: "height,overflow" });
    const startHeight = grid.offsetHeight;

    // Troca o layout e desliza a altura do contentor (não há transform que o substitua sem deformar os cartões).
    const swapLayout = () => {
      holder.dataset.teamView = view;
      gsap.set(grid, { height: "auto" });
      const endHeight = grid.offsetHeight;
      gsap.fromTo(grid, { height: startHeight, overflow: "hidden" }, { height: endHeight, duration: 0.7, ease: "expo.inOut", clearProps: "height,overflow" });
    };

    tl = gsap.timeline({
      onComplete: () => {
        tl = null;
        requestRefresh();
      },
    });

    if (view === "list") {
      tl.to(photos, { clipPath: "inset(0% 0% 100% 0%" + ROUND + ")", duration: 0.5, stagger: 0.04, ease: "expo.inOut" }, 0)
        .to(metas, { autoAlpha: 0, duration: 0.25, stagger: 0.02, ease: "power1.in" }, 0)
        .add(() => {
          gsap.set(items, { clipPath: "inset(0% 100% 0% 0%)" });
          swapLayout();
          gsap.set([...photos, ...metas], { clearProps: "clipPath,opacity,visibility,transform" });
        })
        .to(items, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, stagger: 0.07, ease: "expo.out", clearProps: "clipPath" })
        .fromTo(
          items.map((i) => $(".team_meta", i)).filter(Boolean),
          { x: 24 },
          { x: 0, duration: 1, stagger: 0.07, ease: "expo.out", clearProps: "transform", immediateRender: false },
          "<",
        );
    } else {
      tl.to(items, { clipPath: "inset(0% 0% 0% 100%)", duration: 0.45, stagger: 0.04, ease: "expo.in" }, 0)
        .add(() => {
          gsap.set(items, { clearProps: "clipPath" });
          gsap.set(photos, { clipPath: "inset(100% 0% 0% 0%" + ROUND + ")" });
          gsap.set(metas, { autoAlpha: 0, y: 12 });
          swapLayout();
        })
        .to(photos, { clipPath: "inset(0% 0% 0% 0%" + ROUND + ")", duration: 0.9, stagger: 0.06, ease: "expo.out", clearProps: "clipPath" })
        .to(metas, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.03, ease: "expo.out", clearProps: "opacity,visibility,transform" }, "<.25");
    }
  };
  buttons.forEach((b) => b.addEventListener("click", () => switchTo(b)));

  if (finePointer && motionOK() && grid) initListPreview(holder, grid);
}

/* Na lista, o retrato de quem está sob o cursor segue o rato. */
function initListPreview(holder, grid) {
  const preview = document.createElement("div");
  preview.className = "tpv";
  preview.setAttribute("aria-hidden", "true");
  document.body.appendChild(preview);
  const xTo = gsap.quickTo(preview, "x", { duration: 0.6, ease: "power3" });
  const yTo = gsap.quickTo(preview, "y", { duration: 0.6, ease: "power3" });
  const rotateTo = gsap.quickTo(preview, "rotation", { duration: 0.8, ease: "power3" });
  gsap.set(preview, { xPercent: 14, yPercent: -50, scale: 0.85 });
  let current = null;
  let lastX = 0;

  grid.addEventListener("pointermove", (e) => {
    if (holder.dataset.teamView !== "list") return;
    xTo(e.clientX);
    yTo(e.clientY);
    rotateTo(Math.max(-8, Math.min(8, (e.clientX - lastX) * 0.4)));
    lastX = e.clientX;
    const item = e.target.closest(".team_grid>*");
    if (!item || item === current) return;
    current = item;
    $$(".team_grid>*").forEach((x) => x.classList.toggle("is-active", x === item));
    grid.classList.add("is-hovering");
    const img = $(".team_img", item) || {};
    const src = img.currentSrc || img.src;
    if (!src) return gsap.to(preview, { autoAlpha: 0, duration: 0.3 });
    const next = new Image();
    next.src = src;
    next.alt = "";
    preview.appendChild(next);
    gsap.fromTo(
      next,
      { clipPath: "inset(100% 0% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.7,
        ease: "expo.out",
        onComplete: () => {
          while (preview.children.length > 1) preview.firstChild.remove();
        },
      },
    );
    gsap.to(preview, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "expo.out" });
  });
  grid.addEventListener("pointerleave", () => {
    current = null;
    grid.classList.remove("is-hovering");
    $$(".team_grid>*").forEach((x) => x.classList.remove("is-active"));
    gsap.to(preview, { autoAlpha: 0, scale: 0.85, duration: 0.4 });
  });
}
