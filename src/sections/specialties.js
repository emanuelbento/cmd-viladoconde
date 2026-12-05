// Especialidades: listagem (lista ou grelha) e página de cada especialidade.

import { $, $$, fetchDoc, CLINIC } from "../lib/dom.js";
import { gsap, motionOK, requestRefresh } from "../lib/motion.js";
import { markNextItem } from "./cases.js";

/* ---------- Listagem ---------- */

export function initSpecialtiesList() {
  const view = $("[data-esp-view]");
  if (!view) return;
  const list = $(".esp_list", view);

  // A etiqueta de estado só fica visível quando a especialidade abre brevemente.
  $$("[data-esp-estado]").forEach((tag) => !/brevemente/i.test(tag.textContent) && tag.remove());

  const count = $("[data-esp-count]", view);
  const total = list ? list.children.length : 0;
  if (count && total) count.textContent = total + " especialidades";

  const buttons = $$("[data-view-btn]", view);
  const select = (btn) => {
    const mode = btn.dataset.viewBtn;
    if (view.dataset.view === mode) return;
    const apply = () => {
      view.dataset.view = mode;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    };
    // O Flip (carregado só nesta página) leva cada cartão da posição antiga para a nova.
    const Flip = window.Flip;
    if (!motionOK() || !Flip || !list) {
      apply();
      return requestRefresh();
    }
    gsap.registerPlugin(Flip);
    const texts = $$(".esp_num,.esp_name,.esp_desc,.esp_arrow", list);
    gsap.killTweensOf(texts);
    const state = Flip.getState([...$$(".esp_item", list), ...$$(".esp_media", list)], { props: "borderRadius" });
    apply();
    gsap.set(texts, { autoAlpha: 0 });
    Flip.from(state, { duration: 0.9, ease: "expo.inOut", nested: true, absolute: false, onComplete: requestRefresh });
    gsap.to(texts, { autoAlpha: 1, duration: 0.5, stagger: 0.012, delay: 0.6, ease: "power1.out" });
  };
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => select(btn));
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      select(btn);
    });
  });
}

/* ---------- Página da especialidade ---------- */

export function initSpecialtyDetail() {
  const heading = $("h1[data-bind=name]");
  if (!heading) return;
  const name = heading.textContent.trim();
  $$("span[data-bind=name]").forEach((s) => (s.textContent = name));

  const bookLink = $("[data-espd-book]");
  const slug = bookLink ? bookLink.getAttribute("data-book") : "";
  const status = $("[data-espd-estado]");
  const comingSoon = status && /brevemente/i.test(status.textContent);

  if (comingSoon) {
    // Ainda sem marcações: os botões passam a pedir aviso por WhatsApp.
    document.body.classList.add("is-brevemente");
    status.textContent = "Disponível brevemente";
    const whatsapp = `https://wa.me/${CLINIC.whatsapp}?text=` + encodeURIComponent(`Olá! Gostava de saber quando abre ${name.toLowerCase()}.`);
    $$("[data-espd-book]").forEach((a) => {
      a.removeAttribute("data-book");
      a.href = whatsapp;
      a.target = "_blank";
      a.rel = "noopener";
      const label = a.querySelector("span:last-child");
      if (label) label.textContent = "Avisem-me quando abrir";
    });
    const cardTitle = $(".espd_side .book_card-title");
    if (cardTitle) cardTitle.textContent = "Este serviço abre em breve.";
    const cardText = $(".espd_side .book_card-text");
    if (cardText) cardText.textContent = "Deixe-nos uma mensagem e avisamos quando puder marcar.";
  } else status && status.remove();

  // A equipa vem de uma lista com todos os profissionais: ficam só os desta área.
  let members = 0;
  $$(".espd_team .w-dyn-item").forEach((item) => {
    const link = item.querySelector("[data-esp]");
    if (!link || link.getAttribute("data-esp") !== slug) item.remove();
    else members++;
  });
  if (!members) {
    const team = $("[data-espd-team]");
    if (team) team.innerHTML = "<p>Equipa a confirmar.</p>";
  }

  markNextItem(slug);
  initSpecialtyCases(name);
}

/* Bloco de casos clínicos desta área: liga à lista filtrada; some se a área não tiver casos. */
function initSpecialtyCases(name) {
  const box = $("[data-espd-cases]");
  if (!box) return;
  const link = $("[data-espd-cases-link]", box);
  if (!name || !link) return box.remove();

  box.hidden = true;
  const normalize = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  fetchDoc("/casos")
    .then((doc) => {
      const count = $$(".case_card", doc).filter((card) => $$(".case_tags .tag, .tag", card).some((t) => normalize(t.textContent) === normalize(name))).length;
      if (!count) {
        box.remove();
        return requestRefresh();
      }
      link.href = "/casos?area=" + encodeURIComponent(name);
      link.textContent = count === 1 ? "Ver o caso clínico" : `Ver os ${count} casos clínicos`;
      box.hidden = false;
      requestRefresh();
      if (motionOK())
        gsap.from(box.children, { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.06, ease: "expo.out", scrollTrigger: { trigger: box, start: "top 85%", once: true } });
    })
    .catch(() => {
      box.remove();
      requestRefresh();
    });
}
