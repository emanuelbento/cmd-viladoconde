// Índice de casos clínicos: filtros (Todos, Antes e depois, Percursos) e, com rato,
// uma pré-visualização com fotografia que segue o cursor.
// Se a lista não vier do CMS na própria página, é construída a partir de /casos (6 casos).

import { $, $$, esc, fetchDoc, ARROW_SVG } from "../lib/dom.js";
import { gsap, motionOK, finePointer, requestRefresh } from "../lib/motion.js";
import { armHeadings } from "../global/weight-text.js";

export function initCasesIndex() {
  const root = $("[data-cases-index]");
  if (!root) return;
  const list = $("[data-cases-list]", root);
  const hasRows = $$(".cases-index_row", list).length > 0;

  if (hasRows) return build(root, list);
  fetchDoc("/casos")
    .then((doc) => {
      const items = $$(".case_card", doc)
        .map((card) => {
          const link = $("[data-slug]", card);
          const format = (($(".case_formato", card) || {}).textContent || "").trim();
          return {
            title: ($(".case_title", card) || {}).textContent || "",
            ba: /antes/i.test(format),
            tags: $$(".tag", card).map((t) => t.textContent.trim()),
            duration: ($(".case_dur", card) || {}).textContent || "",
            href: link ? (link.dataset.hrefBase || "/casos/") + link.dataset.slug : "/casos",
          };
        })
        .filter((x) => x.title)
        .slice(0, 6);
      if (!items.length) return root.remove();
      list.innerHTML = items
        .map(
          (x) =>
            `<a class="cases-index_row" role="listitem" href="${esc(x.href)}" data-f="${x.ba ? "ba" : "path"}"><span class="cases-index_num"></span><span class="cases-index_title">${esc(x.title)}</span><span class="cases-index_meta">${x.tags
              .slice(0, 2)
              .map((t) => `<span class="cases-index_tag">${esc(t)}</span>`)
              .join("")}<span class="cases-index_dur">${esc(x.duration)}</span></span><span class="cases-index_arrow">${ARROW_SVG}</span></a>`,
        )
        .join("");
      build(root, list);
    })
    .catch(() => root.remove());
}

function build(root, list) {
  const filters = $("[data-cases-filters]", root);
  const rows = $$(".cases-index_row", list);
  rows.forEach((row, i) => {
    row.dataset.i = i;
    if (!row.dataset.f) row.dataset.f = /antes/i.test(row.dataset.formato || "") ? "ba" : "path";
    if (row.dataset.slug) row.setAttribute("href", "/casos/" + row.dataset.slug);
  });
  const meta = rows.map((row) => ({
    ba: row.dataset.f === "ba",
    label: row.dataset.f === "ba" ? "Antes e depois" : "Percurso",
    title: ($(".cases-index_title", row) || {}).textContent || "",
  }));

  const ba = meta.filter((m) => m.ba).length;
  const options = [
    ["all", "Todos", meta.length],
    ["ba", "Antes e depois", ba],
    ["path", "Percursos", meta.length - ba],
  ].filter((o) => o[2]);
  filters.innerHTML = options
    .map(([key, label, count], i) => `<button type="button" role="tab" class="cases-index_filter" data-filter="${key}" aria-selected="${i === 0}">${label}<span>${count}</span></button>`)
    .join("");

  filters.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    $$("[data-filter]", filters).forEach((x) => x.setAttribute("aria-selected", String(x === btn)));
    const value = btn.dataset.filter;
    const apply = () => rows.forEach((row) => (row.hidden = value !== "all" && row.dataset.f !== value));
    if (!motionOK()) return apply();
    gsap.to(rows, {
      autoAlpha: 0,
      y: 10,
      duration: 0.2,
      onComplete: () => {
        apply();
        gsap.fromTo(
          rows.filter((r) => !r.hidden),
          { autoAlpha: 0, y: 16 },
          { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.05, ease: "expo.out", clearProps: "opacity,visibility,transform" },
        );
        requestRefresh();
      },
    });
  });

  if (motionOK())
    gsap.from(rows, {
      y: 30,
      autoAlpha: 0,
      duration: 1,
      stagger: 0.07,
      ease: "expo.out",
      clearProps: "opacity,visibility,transform",
      scrollTrigger: { trigger: list, start: "top 85%", once: true },
    });

  if (finePointer && motionOK()) initPreview(root, list, rows, meta);
  armHeadings();
  requestRefresh();
}

const photosOf = (row) => {
  const src = (img) => (img && img.getAttribute("src") && !/placeholder/i.test(img.getAttribute("src")) ? img.currentSrc || img.src : "");
  return [src($(".cases-index_img-a", row)), src($(".cases-index_img-b", row))];
};

function initPreview(root, list, rows, meta) {
  const preview = $("[data-cases-preview]", root);
  const inner = $("[data-cases-preview-inner]", root);
  if (!preview || !inner) return;

  // As fotografias só são pedidas quando o cursor se aproxima da lista.
  list.addEventListener(
    "pointerenter",
    () =>
      rows.forEach((row) =>
        photosOf(row).forEach((url) => {
          if (!url) return;
          const img = new Image();
          img.decoding = "async";
          img.src = url;
        }),
      ),
    { once: true },
  );

  const xTo = gsap.quickTo(preview, "x", { duration: 0.6, ease: "power3" });
  const yTo = gsap.quickTo(preview, "y", { duration: 0.6, ease: "power3" });
  const rotateTo = gsap.quickTo(preview, "rotation", { duration: 0.8, ease: "power3" });
  gsap.set(preview, { xPercent: 12, yPercent: -50, scale: 0.8 });
  let current = null;
  let lastX = 0;

  const show = (row) => {
    if (current === row) return;
    current = row;
    const m = meta[+row.dataset.i];
    rows.forEach((r) => r.classList.toggle("is-active", r === row));
    list.classList.add("is-hovering");

    const card = document.createElement("div");
    card.className = "cpv " + (m.ba ? "is-ba" : "is-path");
    const [a, b] = photosOf(row);
    const photos = a ? `<img class="cpv_img" src="${a}" alt="">${m.ba && b ? `<img class="cpv_img" src="${b}" alt="">` : ""}` : "";
    if (a) card.classList.add("has-img");
    card.innerHTML = `${photos}${m.ba ? '<span class="cpv_line"></span>' : ""}<span class="cpv_label">${esc(m.label)}</span><span class="cpv_title">${esc(m.title)}</span>`;
    inner.appendChild(card);
    gsap.fromTo(
      card,
      { clipPath: "inset(100% 0% 0% 0%)" },
      {
        clipPath: "inset(0% 0% 0% 0%)",
        duration: 0.7,
        ease: "expo.out",
        onComplete: () => {
          while (inner.children.length > 1) inner.firstChild.remove();
        },
      },
    );
    gsap.to(preview, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "expo.out", overwrite: "auto" });
  };

  const hide = () => {
    if (!current && !list.classList.contains("is-hovering")) return;
    current = null;
    list.classList.remove("is-hovering");
    rows.forEach((r) => r.classList.remove("is-active"));
    gsap.killTweensOf(preview, "autoAlpha,scale");
    gsap.to(preview, { autoAlpha: 0, scale: 0.8, duration: 0.35, ease: "power2.out", overwrite: "auto" });
  };

  list.addEventListener("pointermove", (e) => {
    xTo(e.clientX);
    yTo(e.clientY);
    rotateTo(Math.max(-8, Math.min(8, (e.clientX - lastX) * 0.4)));
    lastX = e.clientX;
    const row = e.target.closest(".cases-index_row");
    if (row) show(row);
  });
  list.addEventListener("pointerleave", hide);
  document.documentElement.addEventListener("pointerleave", hide);
  addEventListener("blur", hide);

  // À prova de scroll: enquanto a pré-visualização está aberta, confirma a cada frame que o ponteiro ainda está sobre uma linha.
  let px = -1;
  let py = -1;
  addEventListener(
    "pointermove",
    (e) => {
      px = e.clientX;
      py = e.clientY;
    },
    { passive: true },
  );
  gsap.ticker.add(() => {
    if (!current) return;
    if (!document.elementsFromPoint(px, py).some((el) => el !== list && list.contains(el))) hide();
  });
}
