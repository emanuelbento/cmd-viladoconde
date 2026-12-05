// Ajustes de conteúdo comuns: ligações (morada, externas, CMS), acessibilidade, índice das páginas legais
// e dados estruturados das páginas interiores.

import { $, $$, ARROW_SVG, CLINIC } from "../lib/dom.js";
import { ScrollTrigger, scrollToElement } from "../lib/motion.js";

/* ---------- Primeiro ecrã: antes de tudo, para não haver saltos ---------- */

export function prepareDom() {
  // Só o passo 1 da marcação está visível de início.
  $$('[data-book-form] [data-step]:not([data-step="1"]),[data-book-error]').forEach((el) => (el.hidden = true));
  // Ligações do CMS: base + slug.
  $$("[data-href-base]").forEach((a) => {
    const slug = a.getAttribute("data-slug");
    if (slug) a.setAttribute("href", a.getAttribute("data-href-base") + slug);
  });
}

/* ---------- Ligações ---------- */

const isMapsLink = (href) => /maps\.google\.|google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo\.gl/i.test(href || "");

export function initLinks() {
  // Textos com a morada que ainda não são ligação passam a abrir o mapa.
  $$("footer p, [data-cta] div, main p, main div").forEach((el) => {
    if (el.closest("a,[data-visit-map],script,form,[data-book-drawer]") || !/Benguiados/.test(el.textContent)) return;
    if ([...el.children].some((c) => c.tagName !== "BR")) return;
    const a = document.createElement("a");
    a.href = CLINIC.mapsUrl;
    a.innerHTML = el.innerHTML;
    el.innerHTML = "";
    el.appendChild(a);
  });

  // Ligações externas: novo separador e aviso para leitores de ecrã.
  $$("a[href]").forEach((a) => {
    if (isMapsLink(a.getAttribute("href"))) {
      a.href = CLINIC.mapsUrl;
      a.classList.add("is-maplink");
    }
    let url;
    try {
      url = new URL(a.href, location.href);
    } catch {
      return;
    }
    if (!/^https?:$/.test(url.protocol) || url.hostname === location.hostname) return;
    a.target = "_blank";
    a.rel = "noopener";
    if (a.matches(".footer_social-link,[data-social]") || a.querySelector("img")) return;
    if (a.querySelector("svg")) return a.classList.add("is-external-svg");
    if (!a.hasAttribute("data-external")) a.setAttribute("data-external", "");
    if (!a.querySelector(".sr-ext")) a.insertAdjacentHTML("beforeend", '<span class="sr-ext"> (abre noutro separador)</span>');
  });

  // "Seguinte": seta explícita.
  $$(".next_link").forEach((a) => {
    if ($(".next_arrow", a)) return;
    const arrow = document.createElement("span");
    arrow.className = "next_arrow";
    arrow.innerHTML = ARROW_SVG;
    a.appendChild(arrow);
  });
}

/* ---------- Acessibilidade ---------- */

export function initA11y() {
  // Saltar para o conteúdo.
  const main = $("main");
  if (main) {
    if (!main.id) main.id = "conteudo";
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    const skip = document.createElement("a");
    skip.className = "skip-link";
    skip.href = "#" + main.id;
    skip.textContent = "Saltar para o conteúdo";
    document.body.prepend(skip);
  }

  // aria-label só é válido em elementos com papel: os textos divididos e as estrelas ganham um.
  const fixRoles = () =>
    $$("div[aria-label]:not([role]),p[aria-label]:not([role]),span[aria-label]:not([role])").forEach((el) =>
      el.setAttribute("role", el.classList.contains("rv2_stars") ? "img" : "group"),
    );
  fixRoles();
  new MutationObserver(fixRoles).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-label"] });

  // Selo do Webflow (até haver plano de site): fica dentro de uma região com nome, sem o esconder.
  const wrapBadge = () => {
    const badge = $("body > .w-webflow-badge");
    if (!badge) return false;
    let region = document.getElementById("wf-badge-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "wf-badge-region";
      region.setAttribute("role", "region");
      region.setAttribute("aria-label", "Feito em Webflow");
      document.body.appendChild(region);
    }
    region.appendChild(badge);
    return true;
  };
  const observer = new MutationObserver(() => wrapBadge() && observer.disconnect());
  if (!wrapBadge()) observer.observe(document.body, { childList: true });
}

/* ---------- Páginas legais: índice com a secção ativa ---------- */

export function initLegalToc() {
  const toc = $$("[data-toc]");
  const sections = $$("[data-sec]");
  if (!toc.length || !sections.length) return;
  const setActive = (i) =>
    toc.forEach((b) => (b.dataset.toc === String(i) ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
  setActive(0);
  toc.forEach((b) =>
    b.addEventListener("click", (e) => {
      const section = sections[+b.dataset.toc];
      if (!section) return;
      e.preventDefault();
      scrollToElement(section, -110, 1.2);
      history.replaceState(null, "", "#" + section.id);
    }),
  );
  const watch = () => {
    if (ScrollTrigger)
      sections.forEach((s) =>
        ScrollTrigger.create({ trigger: s, start: "top 22%", end: "bottom 22%", onToggle: (self) => self.isActive && setActive(s.dataset.sec) }),
      );
    else {
      const io = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && setActive(en.target.dataset.sec)), {
        rootMargin: "-22% 0px -70% 0px",
      });
      sections.forEach((s) => io.observe(s));
    }
  };
  if (document.readyState === "complete") watch();
  else addEventListener("load", watch, { once: true });
}

/* ---------- Dados estruturados: breadcrumb, perfil do profissional, página da especialidade ---------- */

export function initSchema() {
  const run = () => {
    const origin = location.origin;
    const clinic = { "@id": origin + "/#clinica" };
    const graph = [];
    const h1 = ($("h1")?.textContent || "").trim();

    const breadcrumb = $("nav.breadcrumb");
    if (breadcrumb) {
      const items = [];
      $$("a,span:not([aria-hidden])", breadcrumb).forEach((n) => {
        const name = (n.textContent || "").trim();
        if (!name) return;
        const isLink = n.tagName === "A";
        items.push({
          "@type": "ListItem",
          position: items.length + 1,
          name: isLink ? name : h1 || name,
          item: isLink ? new URL(n.getAttribute("href"), origin).href : origin + location.pathname,
        });
      });
      if (items.length > 1) graph.push({ "@type": "BreadcrumbList", itemListElement: items });
    }

    const physician = $("[data-med-name]");
    if (physician) {
      const img = $(".med_img");
      const specialty = ($("[data-med-esp]")?.textContent || "").trim();
      const facts = {};
      $$(".med_fact").forEach((f) => {
        const keyText = $(".med_fact-key", f)?.textContent || "";
        const key = keyText.trim().toLowerCase();
        const value = (f.textContent || "").replace(keyText, "").trim();
        if (key && value) facts[key] = value;
      });
      const person = {
        "@type": "Physician",
        "@id": origin + location.pathname + "#profissional",
        name: physician.textContent.trim(),
        url: origin + location.pathname,
        medicalSpecialty: specialty || undefined,
        jobTitle: facts["função"] || undefined,
        image: img?.currentSrc || img?.src || undefined,
        worksFor: clinic,
        address: { "@type": "PostalAddress", streetAddress: CLINIC.street, postalCode: CLINIC.postalCode, addressLocality: CLINIC.city, addressCountry: "PT" },
        telephone: CLINIC.phone,
      };
      const licence = Object.keys(facts).find((k) => /c[eé]dula/.test(k));
      if (licence) person.identifier = { "@type": "PropertyValue", name: "Cédula profissional", value: facts[licence] };
      graph.push(person);
    }

    if (/^\/especialidades\/[^/]+/.test(location.pathname) && h1) {
      graph.push({
        "@type": "MedicalWebPage",
        "@id": origin + location.pathname + "#pagina",
        url: origin + location.pathname,
        name: document.title,
        description: $('meta[name="description"]')?.content || undefined,
        specialty: h1,
        publisher: clinic,
        inLanguage: "pt-PT",
      });
    }

    if (!graph.length) return;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    document.head.appendChild(script);
  };
  if (document.readyState === "complete") setTimeout(run, 300);
  else addEventListener("load", () => setTimeout(run, 300), { once: true });
}
