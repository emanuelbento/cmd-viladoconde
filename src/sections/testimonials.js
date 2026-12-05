// Avaliações: uma de cada vez, linha a linha, com arrastar e avanço automático (base Osmo).

import { $, $$, pad2 } from "../lib/dom.js";
import { gsap, SplitText, motionOK } from "../lib/motion.js";

export function initTestimonials() {
  $$("[data-testimonial-wrap]").forEach(initSlider);
}

function initSlider(wrap) {
  const list = $("[data-testimonial-list]", wrap);
  const items = list ? $$("[data-testimonial-item]", list) : [];
  if (!items.length) return;

  const prevBtn = $("[data-prev]", wrap);
  const nextBtn = $("[data-next]", wrap);
  const current = $("[data-current]", wrap);
  const total = $("[data-total]", wrap);
  if (total) total.textContent = pad2(items.length);

  const autoplay = wrap.getAttribute("data-autoplay") === "true";
  const interval = (parseInt(wrap.getAttribute("data-autoplay-duration"), 10) || 6000) / 1000;
  const animated = motionOK() && !!SplitText;

  let active = Math.max(0, items.findIndex((e) => e.classList.contains("is--active")));
  let busy = false;
  let delayed = null;
  let inView = false;
  let hovering = false;

  const slides = items.map((item) => ({
    item,
    targets: [$("[data-testimonial-text]", item), ...$$("[data-testimonial-split]", item)].filter(Boolean),
    splits: [],
    stars: $(".rv2_stars", item),
    lines() {
      return this.splits.flatMap((s) => s.lines);
    },
  }));

  const setVisible = (i, on) => {
    const item = slides[i].item;
    item.classList.toggle("is--active", on);
    item.setAttribute("aria-hidden", String(!on));
    if (gsap) gsap.set(item, { autoAlpha: on ? 1 : 0, pointerEvents: on ? "auto" : "none" });
    else {
      item.style.opacity = on ? 1 : 0;
      item.style.visibility = on ? "visible" : "hidden";
    }
  };
  slides.forEach((_, i) => setVisible(i, i === active));
  if (current) current.textContent = pad2(active + 1);

  if (animated)
    slides.forEach((s, i) => {
      s.splits = s.targets.map((el) =>
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "text-line",
          autoSplit: true,
          onSplit: (self) => gsap.set(self.lines, { yPercent: i === active ? 0 : 110 }),
        }),
      );
      if (s.stars) gsap.set(s.stars, { clipPath: i === active ? "inset(0% 0% 0% 0%)" : "inset(0% 100% 0% 0%)" });
    });

  const go = (next) => {
    if (busy || next === active) return;
    busy = true;
    const from = slides[active];
    const to = slides[next];
    const done = () => {
      setVisible(active, false);
      setVisible(next, true);
      active = next;
      if (current) current.textContent = pad2(active + 1);
      busy = false;
    };
    if (!animated) return done();

    gsap.set(to.item, { autoAlpha: 1, pointerEvents: "auto" });
    gsap.set(to.lines(), { yPercent: 110 });
    const tl = gsap.timeline({ defaults: { ease: "power4.inOut" }, onComplete: done });
    tl.to(from.lines(), { yPercent: -110, duration: 0.6, stagger: { amount: 0.25 } }, 0);
    if (from.stars) tl.to(from.stars, { clipPath: "inset(0% 0% 0% 100%)", duration: 0.5 }, 0);
    tl.to(to.lines(), { yPercent: 0, duration: 0.75, stagger: { amount: 0.4 } }, ">-=0.3");
    if (to.stars) tl.fromTo(to.stars, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8 }, "<");
    tl.set(from.item, { autoAlpha: 0 }, ">");
  };
  const next = () => go((active + 1) % slides.length);
  const prev = () => go((active - 1 + slides.length) % slides.length);

  const schedule = () => {
    delayed && delayed.kill();
    if (!autoplay || !motionOK() || !inView || hovering) return;
    delayed = gsap.delayedCall(interval, () => {
      if (!busy) next();
      schedule();
    });
  };

  nextBtn && nextBtn.addEventListener("click", () => (next(), schedule()));
  prevBtn && prevBtn.addEventListener("click", () => (prev(), schedule()));
  addEventListener("keydown", (e) => {
    if (!inView) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "ArrowRight") next(), schedule();
    if (e.key === "ArrowLeft") prev(), schedule();
  });

  // Arrastar ou deslizar.
  const main = $(".rv2_main", wrap) || list;
  let start = null;
  main.addEventListener("pointerdown", (e) => !e.button && (start = { x: e.clientX, y: e.clientY }), { passive: true });
  addEventListener("pointermove", (e) => start && Math.abs(e.clientX - start.x) > 8 && main.classList.add("is-drag"), { passive: true });
  addEventListener("pointerup", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    main.classList.remove("is-drag");
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      dx < 0 ? next() : prev();
      schedule();
    }
  });

  wrap.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    hovering = true;
    delayed && delayed.kill();
  });
  wrap.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    hovering = false;
    schedule();
  });
  new IntersectionObserver(
    (entries) => {
      inView = entries[0].isIntersecting;
      if (inView) schedule();
      else delayed && delayed.kill();
    },
    { threshold: 0.3 },
  ).observe(wrap);
}
