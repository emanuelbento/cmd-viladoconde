// Contactos: mapa, perguntas frequentes, copiar contactos e "Ver a lista completa" dos acordos.

import { $, $$, esc, CLINIC } from "../lib/dom.js";
import { gsap, motionOK, requestRefresh, scrollToElement } from "../lib/motion.js";

const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${CLINIC.lngLat[1]},${CLINIC.lngLat[0]}`;
const MAPLIBRE = "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl";

export function initContacts() {
  $$("[data-visit-map]").forEach(initMap);
  initFaq();
  initCopy();
  $$("[data-acc-more]").forEach((link) =>
    link.addEventListener("click", (e) => {
      const target = $("#parceiros-title");
      if (!target) return;
      e.preventDefault();
      scrollToElement(target, -120);
    }),
  );
}

/* ---------- Perguntas frequentes: uma aberta de cada vez ---------- */
// A resposta abre em altura: num acordeão não há transform que empurre o conteúdo de baixo.

function initFaq() {
  const list = $("[data-faq]");
  if (!list) return;
  const items = $$(".faq_item", list);
  const DURATION = 0.7;

  const setOpen = (item, open) => {
    item.classList.toggle("is-open", open);
    $("summary", item).setAttribute("aria-expanded", open);
    const answer = $(".faq_a", item);
    if (!motionOK()) {
      item.open = open;
      return requestRefresh();
    }
    gsap.killTweensOf(answer);
    if (open) {
      const from = item.open ? answer.offsetHeight : 0;
      item.open = true;
      gsap.fromTo(answer, { height: from }, { height: "auto", duration: DURATION, ease: "expo.out", clearProps: "height", onComplete: requestRefresh });
      return;
    }
    gsap.fromTo(
      answer,
      { height: answer.offsetHeight },
      {
        height: 0,
        duration: DURATION,
        ease: "expo.out",
        onComplete: () => {
          if (!item.classList.contains("is-open")) {
            item.open = false;
            gsap.set(answer, { clearProps: "height" });
          }
          requestRefresh();
        },
      },
    );
  };

  items.forEach((item) => {
    item.classList.toggle("is-open", item.open);
    $("summary", item).addEventListener("click", (e) => {
      e.preventDefault();
      const open = !item.classList.contains("is-open");
      if (open) items.forEach((other) => other !== item && other.classList.contains("is-open") && setOpen(other, false));
      setOpen(item, open);
    });
  });
}

/* ---------- Copiar telefone e email ---------- */

function initCopy() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn || !navigator.clipboard) return;
    const label = btn.textContent;
    navigator.clipboard
      .writeText(btn.dataset.copy)
      .then(() => {
        btn.textContent = "Copiado";
        setTimeout(() => (btn.textContent = label), 1600);
      })
      .catch(() => {});
  });
}

/* ---------- Mapa ---------- */
// Até a pessoa interagir com a página fica uma ilustração estática.
// O mapa vetorial (MapLibre e OpenFreeMap, sem cookies, cerca de 800 KB) só carrega
// quando está perto do ecrã e depois da primeira interação, nas cores do site.

const WAKE_EVENTS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"];
const ROADS = [
  ["h", 44, 14],
  ["h", 18, 7],
  ["h", 78, 6],
  ["v", 30, 9],
  ["v", 57, 7],
  ["v", 84, 6],
];

function initMap(holder) {
  const address = holder.getAttribute("data-visit-map") || `${CLINIC.street}, ${CLINIC.postalCode} ${CLINIC.city}`;
  const parts = address.split(",");
  const line1 = parts.slice(0, 2).join(",").trim();
  const line2 = parts.slice(2).join(",").trim().replace(/^\d{4}-\d{3}\s*/, "");
  const external = '<span class="sr-ext"> (abre noutro separador)</span>';

  holder.innerHTML = `<div class="vmap_base" aria-hidden="true">${ROADS.map(
    ([dir, pos, w]) => `<span class="vmap_road is-${dir}" style="${dir === "h" ? "top" : "left"}:${pos}%;--w:${w}px"></span>`,
  ).join(
    "",
  )}<span class="vmap_road is-d"></span><span class="vmap_block" style="left:63%;top:6%;width:19%;height:30%"></span><span class="vmap_block" style="left:5%;top:56%;width:22%;height:32%"></span><span class="vmap_block is-park" style="left:34%;top:58%;width:20%;height:28%"></span><span class="vmap_fallpin"><i></i></span></div>
<div class="vmap_canvas" role="region" aria-label="Mapa com a localização do centro, ${esc(line1)}"></div>
<div class="vmap_zoom" hidden><button type="button" data-z="1" aria-label="Aproximar">+</button><button type="button" data-z="-1" aria-label="Afastar">−</button><button type="button" data-z="0" aria-label="Voltar ao centro"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button></div>
<div class="vmap_bar"><p class="vmap_addr"><b>${esc(line1)}</b><span>${esc(line2 || CLINIC.city)}</span></p><div class="vmap_actions"><a class="vmap_btn" href="${DIRECTIONS_URL}" target="_blank" rel="noopener" data-external>Como chegar${external}</a><a class="vmap_btn is-ghost" href="${CLINIC.mapsUrl}" target="_blank" rel="noopener" data-external>Google Maps${external}</a></div></div>`;

  let near = false;
  let awake = false;
  let started = false;
  const maybeStart = () => {
    if (!near || !awake || started) return;
    started = true;
    startMap(holder);
  };
  const wake = () => {
    awake = true;
    WAKE_EVENTS.forEach((t) => removeEventListener(t, wake, true));
    maybeStart();
  };
  WAKE_EVENTS.forEach((t) => addEventListener(t, wake, { capture: true, passive: true }));
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      near = true;
      maybeStart();
    },
    { rootMargin: "200px 0px" },
  );
  io.observe(holder);
}

function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = MAPLIBRE + ".css";
    document.head.appendChild(css);
    const script = document.createElement("script");
    script.src = MAPLIBRE + ".js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function mapColors() {
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return {
    land: css("--_base-color---support--marfim") || "#F4EEE6",
    water: "#E2D6C8",
    park: "#ECE3D6",
    building: "#EADFD1",
    buildingLine: "#DDCFBF",
    road: "#FFFFFF",
    casing: "#E3D5C5",
    rail: "#D6C6B4",
    label: "#8B7062",
  };
}

/* Repinta o estilo Positron do OpenFreeMap com a paleta do site. */
function paintMap(map, C) {
  map.getStyle().layers.forEach((layer) => {
    const id = layer.id;
    const paint = (k, v) => {
      try {
        map.setPaintProperty(id, k, v);
      } catch {
        /* camada sem esta propriedade */
      }
    };
    const layout = (k, v) => {
      try {
        map.setLayoutProperty(id, k, v);
      } catch {
        /* camada sem esta propriedade */
      }
    };
    switch (layer.type) {
      case "background":
        return paint("background-color", C.land);
      case "fill":
        if (/water|ocean|sea/.test(id)) paint("fill-color", C.water);
        else if (/park|grass|wood|forest|green|cemetery|pitch|landcover|landuse/.test(id)) paint("fill-color", C.park);
        else if (/building/.test(id)) {
          paint("fill-color", C.building);
          paint("fill-outline-color", C.buildingLine);
        } else paint("fill-color", C.land);
        return;
      case "fill-extrusion":
        return layout("visibility", "none");
      case "line":
        if (/water|river|stream|canal/.test(id)) paint("line-color", C.water);
        else if (/boundary|admin/.test(id)) layout("visibility", "none");
        else if (/rail|transit/.test(id)) paint("line-color", C.rail);
        else if (/casing|outline/.test(id)) paint("line-color", C.casing);
        else paint("line-color", C.road);
        return;
      case "symbol":
        if (/poi|housenum|transit|aerialway|airport/.test(id)) return layout("visibility", "none");
        paint("text-color", C.label);
        paint("text-halo-color", C.land);
        paint("text-halo-width", 1.4);
        paint("icon-opacity", 0);
    }
  });
}

function startMap(holder) {
  const canvas = $(".vmap_canvas", holder);
  const zoom = $(".vmap_zoom", holder);
  const animate = motionOK();
  loadMapLibre()
    .catch(() => {})
    .then(() => {
      const ml = window.maplibregl;
      if (!ml || (ml.supported && !ml.supported())) return;
      const view = { center: CLINIC.lngLat, zoom: 16.3, pitch: 48, bearing: -16 };
      const colors = mapColors();
      const map = new ml.Map({
        container: canvas,
        style: "https://tiles.openfreemap.org/styles/positron",
        center: CLINIC.lngLat,
        zoom: animate ? 13.4 : view.zoom,
        pitch: animate ? 0 : view.pitch,
        bearing: animate ? 0 : view.bearing,
        attributionControl: { compact: true },
        cooperativeGestures: true,
        dragRotate: false,
        touchPitch: false,
        maxZoom: 18.5,
        minZoom: 12,
        locale: {
          "CooperativeGesturesHandler.WindowsHelpText": "Use Ctrl + scroll para aproximar o mapa",
          "CooperativeGesturesHandler.MacHelpText": "Use ⌘ + scroll para aproximar o mapa",
          "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
          "AttributionControl.ToggleAttribution": "Créditos do mapa",
        },
      });
      map.on("styledata", () => paintMap(map, colors));
      map.once("load", () => {
        paintMap(map, colors);
        const marker = document.createElement("a");
        marker.className = "vmap_marker";
        marker.href = CLINIC.mapsUrl;
        marker.target = "_blank";
        marker.rel = "noopener";
        marker.setAttribute("aria-label", "Abrir a localização no Google Maps (abre noutro separador)");
        marker.innerHTML = '<span class="vmap_pin"><i></i></span><span class="vmap_tag"><b>CMD</b><span>Centro Médico e Dentário de Vila do Conde</span></span>';
        new ml.Marker({ element: marker, anchor: "left", offset: [-15, 0] }).setLngLat(CLINIC.lngLat).addTo(map);
        holder.classList.add("is-live");
        zoom.hidden = false;
        const credits = $(".maplibregl-ctrl-attrib", holder);
        if (credits) {
          credits.classList.remove("maplibregl-compact-show");
          credits.removeAttribute("open");
        }
        if (animate) {
          gsap.fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1, ease: "power2.out" });
          gsap.from($(".vmap_tag", marker), { x: -12, autoAlpha: 0, duration: 1, delay: 2.2, ease: "expo.out" });
          map.flyTo({ ...view, duration: 2600, essential: true, easing: (t) => 1 - Math.pow(2, -10 * t) });
        } else canvas.style.opacity = 1;
        zoom.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-z]");
          if (!btn) return;
          const step = +btn.dataset.z;
          if (step) map.easeTo({ zoom: map.getZoom() + step, duration: animate ? 500 : 0 });
          else map.easeTo({ ...view, duration: animate ? 1200 : 0 });
        });
      });
    });
}
