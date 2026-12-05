// Gaveta de marcação: 4 passos (especialidade, dia e período, dados, confirmação) e envio pelo formulário do Webflow.
// Abre a partir de qualquer [data-book] (data-book="slug-da-especialidade", data-book-prof="slug-do-profissional").

import { $, $$, esc, WEEKDAYS, MONTHS, CLINIC } from "../lib/dom.js";
import { gsap, motionOK, isPhone, stopScroll, startScroll, onReady } from "../lib/motion.js";
import { agenda, onAgendaUpdate } from "../data/agenda.js";
import { onHoursUpdate } from "../data/hours.js";
import { closeMenu } from "../global/nav.js";
import { createCalendar } from "./calendar.js";

const STEP_NAMES = ["Especialidade", "Dia e período", "Os seus dados", "Confirmação"];

// Usado só se a lista do CMS ([data-book-data]) não vier na página.
const FALLBACK_SPECIALTIES = [
  ["medicina-dentaria", "Medicina Dentária"],
  ["harmonizacao-orofacial", "Harmonização e Estética Facial"],
  ["neurologia", "Neurologia"],
  ["endocrinologia", "Endocrinologia"],
  ["psicologia", "Psicologia"],
  ["podologia", "Podologia"],
  ["osteopatia", "Osteopatia"],
  ["radiologia-dentaria", "Radiologia Dentária", true],
];
const FALLBACK_PROFS = [
  { slug: "maria-lourenco", nome: "Dra. Maria Lourenço", esp: "medicina-dentaria", img: true, also: ["harmonizacao-orofacial"] },
  { slug: "bruno-carvalho", nome: "Dr. Bruno Carvalho", esp: "neurologia", img: true },
];

const choice = (name, id, value, label, attrs = "") =>
  `<label class="choice"><input type="radio" name="${name}" data-name="${name}" id="${id}" value="${esc(value)}"${attrs}><span>${label}</span></label>`;

const digits = (v) => v.replace(/[\s.\-()]/g, "").replace(/^(\+351|00351)/, "");
const formatPhone = (v) => digits(v).replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");

/* Teclado ou rato: com teclado não há avanço automático ao escolher a especialidade. */
let usingPointer = true;
addEventListener("pointerdown", () => (usingPointer = true), true);
addEventListener("keydown", (e) => e.key !== "Escape" && (usingPointer = false), true);

export function initBooking(brandSvg) {
  const drawer = $("[data-book-drawer]");
  const overlay = $("[data-book-overlay]");
  const form = $("[data-book-form]");
  if (!drawer || !form) return;

  // O scroll interno da gaveta não pode ser apanhado pelo Lenis.
  [drawer, ...$$(".book_body", drawer)].forEach((el) => el.setAttribute("data-lenis-prevent", ""));

  const body = form.parentElement;
  const success = $(".w-form-done", body);
  const failure = $(".w-form-fail", body);
  const stepLabel = $("[data-book-steplabel]");
  const prevBtn = $("[data-book-prev]");
  const nextBtn = $("[data-book-next]");
  const nextLabel = $("[data-next-label]");
  const footer = $("[data-book-foot]");
  const errorBox = $("[data-book-error]");

  /* ---------- Dados ---------- */

  let specialties = $$("[data-book-data] [data-esp-slug]").map((el) => ({
    slug: el.dataset.espSlug,
    nome: el.dataset.espNome || el.textContent.trim(),
    breve: /brevemente/i.test(el.dataset.espEstado || ""),
  }));
  if (!specialties.length) specialties = FALLBACK_SPECIALTIES.map(([slug, nome, breve]) => ({ slug, nome, breve: !!breve }));

  let profs = $$("[data-book-data] [data-prof-slug]").map((el) => ({
    slug: el.dataset.profSlug,
    nome: el.dataset.profNome,
    esp: el.dataset.profEsp,
    img: !!el.dataset.profImg,
  }));
  if (!profs.length) profs = FALLBACK_PROFS;
  const useAgenda = () => agenda.profs && agenda.profs.length && (profs = agenda.profs);
  useAgenda();

  const specialty = (slug) => specialties.find((s) => s.slug === slug);
  const prof = (slug) => profs.find((p) => p.slug === slug);
  const profsFor = (esp) => profs.filter((p) => !/a confirmar/i.test(p.nome || "") && (p.esp === esp || (p.also || []).includes(esp)));

  const state = { step: 1, esp: null, prof: "sem-preferencia", data: null, periodo: null, open: false, animating: false, sending: false };
  let returnFocus = null;

  /* ---------- Campos gerados ---------- */

  $("[data-opt-esp]").innerHTML = specialties
    .map((s) =>
      choice("Especialidade", "esp-" + s.slug, s.nome, esc(s.nome) + (s.breve ? "<small>Brevemente</small>" : ""), (s.breve ? " disabled" : "") + ` data-slug="${s.slug}"`),
    )
    .join("");

  $("[data-opt-per]").innerHTML =
    choice("Periodo", "per-manha", "Manhã", "Manhã<small data-per-manha>9h30 às 12h</small>") +
    choice("Periodo", "per-tarde", "Tarde", "Tarde<small data-per-tarde>14h30 às 19h</small>");

  $("[data-opt-fields]").innerHTML = `<div class="field" data-field="nome"><label for="f-nome">Nome completo</label><input id="f-nome" name="Nome" data-name="Nome" autocomplete="name" required><span class="field_error" id="f-nome-err" hidden></span></div><div class="field" data-field="tel"><label for="f-tel">Telemóvel</label><div class="phone_wrap"><span>+351</span><input id="f-tel" name="Telemovel" data-name="Telemovel" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="912 345 678" required></div><span class="field_error" id="f-tel-err" hidden></span></div><div class="field" data-field="email"><label for="f-email">Email <span class="opt">(opcional)</span></label><input id="f-email" name="Email" data-name="Email" type="email" autocomplete="email" placeholder="nome@exemplo.pt"><span class="field_error" id="f-email-err" hidden></span></div><div class="book_fieldset" role="radiogroup" aria-label="Primeira consulta"><div class="book_legend">É a primeira consulta no centro?</div><div class="choice_grid">${choice("Primeira consulta", "pri-sim", "Sim", "Sim, é a primeira", " checked")}${choice("Primeira consulta", "pri-nao", "Não", "Já sou paciente")}</div></div><div class="field" data-field="motivo"><label for="f-notas">Motivo da consulta</label><textarea id="f-notas" name="Motivo" data-name="Motivo" maxlength="400" required placeholder="Ex.: consulta de rotina, dor de dentes há uma semana…" aria-describedby="f-notas-hint"></textarea><span class="field_count" data-count aria-hidden="true">0/400</span><span class="field_error" id="f-notas-err" hidden></span><p class="field_hint" id="f-notas-hint">Não partilhe aqui informação clínica detalhada.</p></div>`;

  $("[data-opt-consent]").innerHTML =
    '<label class="check" for="f-consent"><input type="checkbox" id="f-consent" name="Consentimento" data-name="Consentimento" value="Sim"><span>Autorizo o Centro Médico e Dentário de Vila do Conde a usar estes dados apenas para tratar este pedido de marcação, conforme a <a class="link-arrow" href="/politica-de-privacidade">política de privacidade</a>.</span></label>';

  const hidden = (name) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.setAttribute("data-name", name);
    form.appendChild(input);
    return input;
  };
  const refField = hidden("Referencia");
  const whenField = hidden("Preferencia");
  const profField = hidden("Profissional escolhido");

  const field = (name) => form.querySelector(`[name="${name}"]`);
  const inputs = { nome: field("Nome"), tel: field("Telemovel"), email: field("Email"), motivo: field("Motivo") };
  const consent = field("Consentimento");

  if (success) {
    success.innerHTML = `<div class="book_success"><div class="book_success-mono" aria-hidden="true"></div><h2 class="book_title" tabindex="-1">Pedido recebido.</h2><p class="book_intro" data-success-text></p><p class="book_intro">Referência <span class="book_ref" data-ref></span></p><div class="book_success-actions"><button class="button" type="button" data-book-done><span class="button_dot" aria-hidden="true"></span>Voltar ao site</button><a class="button is-secondary" data-wa target="_blank" rel="noopener" href="https://wa.me/${CLINIC.whatsapp}">Enviar também por WhatsApp</a></div></div>`;
    if (brandSvg) {
      const svg = brandSvg.cloneNode(true);
      svg.removeAttribute("id");
      $(".book_success-mono", success).appendChild(svg);
    }
  }
  if (failure) failure.innerHTML = `<div>Não foi possível enviar o pedido. Tente outra vez ou ligue para o <a href="tel:${CLINIC.phone}">${CLINIC.phoneLabel}</a>.</div>`;

  const calendar = createCalendar(form);

  /* ---------- Passo 2: profissionais ---------- */

  function renderProfs() {
    const list = profsFor(state.esp);
    const fieldset = $("[data-prof-fs]");
    const single = list.length === 1;
    const preview = (p) =>
      `${p.img ? `<img class="prof_img" src="${esc(p.img)}" alt="" loading="lazy">` : '<em class="prof_img is-empty" aria-hidden="true"></em>'}<em class="prof_txt">${esc(p.nome)}<small>${esc(p.area || (specialty(p.esp) || {}).nome || "")}${p.datas ? " · em dias marcados" : ""}</small></em>`;

    if (single) state.prof = list[0].slug;
    else if (state.prof !== "sem-preferencia" && !list.some((p) => p.slug === state.prof)) state.prof = "sem-preferencia";

    $("[data-opt-prof]").innerHTML = single
      ? choice("Profissional", "prof-" + list[0].slug, list[0].nome, preview(list[0]) + '<em class="prof_note">É quem dá esta consulta no centro.</em>', ` checked data-slug="${list[0].slug}"`)
      : choice("Profissional", "prof-sem", "Sem preferência", "Sem preferência<small>Primeiro disponível</small>", state.prof === "sem-preferencia" ? " checked" : "") +
        list.map((p) => choice("Profissional", "prof-" + p.slug, p.nome, preview(p), (state.prof === p.slug ? " checked" : "") + ` data-slug="${p.slug}"`)).join("");

    fieldset.hidden = !list.length;
    fieldset.classList.toggle("is-single", single);
    const legend = fieldset.querySelector(".book_legend,legend");
    if (legend) {
      if (!legend.dataset.l) legend.dataset.l = legend.textContent;
      legend.textContent = single ? "Quem o vai acompanhar" : legend.dataset.l;
    }
  }

  /* ---------- Navegação entre passos ---------- */

  const stepEl = (n) => form.querySelector(`[data-step="${n}"]`);

  function updateChrome() {
    $$(".book_progress-bar", drawer).forEach((bar, i) => bar.style.setProperty("--p", i < state.step ? 1 : 0));
    stepLabel.textContent = state.step <= 4 ? `Passo ${state.step} de 4 · ${STEP_NAMES[state.step - 1]}` : "Pedido enviado";
    prevBtn.toggleAttribute("disabled", state.step === 1);
    prevBtn.style.visibility = state.step === 1 ? "hidden" : "";
    nextLabel.textContent = state.step === 4 ? (state.sending ? "A enviar…" : "Enviar pedido") : "Continuar";
    footer.style.display = state.step === 5 ? "none" : "";
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
    if (motionOK()) gsap.fromTo(errorBox, { x: -8 }, { x: 0, duration: 0.6, ease: "elastic.out(1,.3)" });
    errorBox.scrollIntoView({ block: "nearest" });
  }
  const clearError = () => (errorBox.hidden = true);

  const focusTitle = (step) => {
    const title = step && step.querySelector(".book_title,h2,h3,legend");
    if (!title) return;
    title.setAttribute("tabindex", "-1");
    title.focus({ preventScroll: true });
  };

  function goTo(n, direction = 1) {
    if (state.animating) return;
    const from = stepEl(state.step);
    const to = stepEl(n);
    clearError();
    if (n === 2) {
      renderProfs();
      calendar.render();
    }
    if (n === 4) renderReview();

    const swap = () => {
      from.hidden = true;
      to.hidden = false;
      state.step = n;
      updateChrome();
      body.scrollTop = 0;
      focusTitle(to);
    };
    if (!motionOK() || from === to) return swap();

    state.animating = true;
    const phone = isPhone();
    gsap
      .timeline({ onComplete: () => (state.animating = false) })
      .to(from, { x: -28 * direction, autoAlpha: 0, duration: phone ? 0.12 : 0.22, ease: "power2.in" })
      .set(from, { clearProps: "all" })
      .add(swap)
      .fromTo(to, { x: 28 * direction, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: phone ? 0.26 : 0.5, ease: "expo.out", clearProps: "all" });
  }

  /* ---------- Validação ---------- */

  const rules = {
    nome: () => (inputs.nome.value.trim().split(/\s+/).filter(Boolean).length < 2 ? "Escreva o nome e o apelido." : ""),
    tel: () => (/^(9[1236]\d{7}|2\d{8})$/.test(digits(inputs.tel.value)) ? "" : "Confirme o número: 9 algarismos, a começar por 9 ou 2."),
    email: () => {
      const v = inputs.email.value.trim();
      return v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Confirme o email, por exemplo nome@exemplo.pt." : "";
    },
    motivo: () => (inputs.motivo.value.trim().length < 3 ? "Diga-nos em poucas palavras o motivo da consulta." : ""),
  };

  function setFieldError(name, message) {
    const wrap = form.querySelector(`[data-field="${name}"]`);
    const error = $(".field_error", wrap);
    const input = inputs[name];
    if (message) {
      wrap.setAttribute("data-invalid", "");
      error.textContent = message;
      error.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", error.id);
    } else {
      wrap.removeAttribute("data-invalid");
      error.hidden = true;
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    return !message;
  }

  function validateStep() {
    if (state.step === 1) {
      const checked = form.querySelector('input[name="Especialidade"]:checked');
      if (!checked) return showError("Escolha uma especialidade para continuar."), false;
      state.esp = checked.dataset.slug;
      return true;
    }
    if (state.step === 2) {
      const profInput = form.querySelector('input[name="Profissional"]:checked');
      state.prof = profInput && profInput.dataset.slug ? profInput.dataset.slug : "sem-preferencia";
      const day = form.querySelector('input[name="Dia"]:checked');
      const period = form.querySelector('input[name="Periodo"]:checked');
      if (day && period) {
        state.data = day.value;
        state.periodo = period.value;
        return true;
      }
      showError(!day && !period ? "Escolha um dia e o período que prefere." : !day ? "Escolha um dia." : "Escolha o período: manhã ou tarde.");
      return false;
    }
    if (state.step === 3) {
      const results = Object.keys(rules).map((name) => [name, setFieldError(name, rules[name]())]);
      const firstInvalid = results.find(([, ok]) => !ok);
      if (firstInvalid) inputs[firstInvalid[0]].focus();
      return !firstInvalid;
    }
    if (state.step === 4 && !consent.checked) {
      showError("Para enviar o pedido, autorize o uso dos dados para a marcação.");
      consent.focus();
      return false;
    }
    return true;
  }

  /* ---------- Resumo e envio ---------- */

  function summary() {
    const esp = specialty(state.esp) || {};
    const p = prof(state.prof);
    const date = new Date(state.data + "T12:00:00");
    const firstVisit = (form.querySelector('input[name="Primeira consulta"]:checked') || {}).value === "Sim";
    return {
      esp: esp.nome,
      prof: p ? p.nome : "Sem preferência",
      quando:
        state.data === "espera"
          ? `Lista de espera · ${state.periodo}`
          : `${WEEKDAYS[date.getDay()]}, ${date.getDate()} de ${MONTHS[date.getMonth()]} · ${state.periodo}`,
      nome: inputs.nome.value.trim().replace(/\s+/g, " "),
      tel: "+351 " + formatPhone(inputs.tel.value),
      email: inputs.email.value.trim() || "Não indicado",
      primeira: firstVisit ? "Sim" : "Já é paciente",
      notas: inputs.motivo.value.trim(),
    };
  }

  function renderReview() {
    const s = summary();
    const rows = [
      ["Especialidade", s.esp, 1],
      ["Profissional", s.prof, 2],
      ["Quando", s.quando, 2],
      ["Nome", s.nome, 3],
      ["Telemóvel", s.tel, 3],
      ["Email", s.email, 3],
      ["1.ª consulta", s.primeira, 3],
    ];
    if (s.notas) rows.push(["Motivo", s.notas, 3]);
    $("[data-review]").innerHTML = rows
      .map(
        ([key, value, step]) =>
          `<div class="review_row"><div class="review_key">${key}</div><div class="review_val">${esc(value)}</div><button type="button" data-goto="${step}" aria-label="Alterar ${key.toLowerCase()}">Alterar</button></div>`,
      )
      .join("");
  }

  $("[data-review]").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-goto]");
    if (!btn) return;
    e.preventDefault();
    goTo(+btn.dataset.goto, -1);
  });

  let submitting = false;

  function send() {
    const s = summary();
    const ref = "CMD-" + Date.now().toString(36).slice(-5).toUpperCase();
    refField.value = ref;
    whenField.value = s.quando;
    profField.value = s.prof;
    if (success) {
      $("[data-ref]", success).textContent = ref;
      const firstName = s.nome.split(" ")[0];
      $("[data-success-text]", success).textContent =
        state.data === "espera"
          ? `Obrigado, ${firstName}. Ficou na lista de espera de ${s.esp}. Assim que houver uma data, a equipa liga-lhe para o ${s.tel}.`
          : `Obrigado, ${firstName}. Recebemos o seu pedido de ${s.esp} para ${s.quando.toLowerCase()}. A equipa liga-lhe para o ${s.tel} para confirmar a hora.`;
      $("[data-wa]", success).href =
        `https://wa.me/${CLINIC.whatsapp}?text=` +
        encodeURIComponent(
          `Olá! Fiz um pedido de marcação no site (ref. ${ref}).\nEspecialidade: ${s.esp}\nProfissional: ${s.prof}\nPreferência: ${s.quando}\nNome: ${s.nome}\nTelemóvel: ${s.tel}`,
        );
    }
    state.sending = true;
    updateChrome();

    // O envio é feito pelo próprio formulário do Webflow (proteção anti-spam incluída).
    submitting = true;
    try {
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    } finally {
      submitting = false;
    }

    // O Webflow mostra .w-form-done ou .w-form-fail quando o pedido termina.
    const started = Date.now();
    const poll = setInterval(() => {
      const ok = success && getComputedStyle(success).display !== "none";
      const failed = failure && getComputedStyle(failure).display !== "none";
      if (!ok && !failed && Date.now() - started <= 12000) return;
      clearInterval(poll);
      state.sending = false;
      if (ok) {
        state.step = 5;
        updateChrome();
        const title = $("h2", success);
        title && title.focus({ preventScroll: true });
        if (motionOK())
          gsap.fromTo($(".book_success-mono", success), { scale: 0.6, autoAlpha: 0, rotation: -10 }, { scale: 1, autoAlpha: 1, rotation: 0, duration: 1.1, ease: "expo.out" });
      } else {
        updateChrome();
        showError(`Não foi possível enviar o pedido. Tente outra vez ou ligue para o ${CLINIC.phoneLabel}.`);
      }
    }, 120);
  }

  /* ---------- Eventos do formulário ---------- */

  // Enter ou um submit que não venha de "Enviar pedido" passam pelo botão: valida e avança.
  form.addEventListener(
    "submit",
    (e) => {
      if (submitting) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      nextBtn.click();
    },
    true,
  );
  nextBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (state.animating || state.sending || !validateStep()) return;
    if (state.step === 4) send();
    else goTo(state.step + 1);
  });
  prevBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (state.step > 1) goTo(state.step - 1, -1);
  });
  form.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "radio" && e.target.type !== "checkbox") {
      e.preventDefault();
      nextBtn.click();
    }
  });
  form.addEventListener("change", (e) => {
    const name = e.target.name;
    if (name === "Especialidade" && state.step === 1) {
      state.esp = e.target.dataset.slug;
      clearError();
      if (usingPointer) setTimeout(() => state.step === 1 && !state.animating && nextBtn.click(), 300);
    }
    if (name === "Profissional") calendar.refresh();
    if (name === "Dia" || name === "Periodo" || name === "Consentimento") clearError();
  });

  Object.entries(inputs).forEach(([name, input]) => {
    const wrap = form.querySelector(`[data-field="${name}"]`);
    input.addEventListener("input", () => {
      if (wrap.hasAttribute("data-invalid")) setFieldError(name, "");
      if (wrap.hasAttribute("data-touched")) wrap.toggleAttribute("data-valid", !rules[name]() && !!input.value.trim());
    });
    input.addEventListener("blur", () => {
      if (!input.value.trim()) return wrap.removeAttribute("data-valid");
      wrap.setAttribute("data-touched", "");
      const message = rules[name]();
      setFieldError(name, message);
      wrap.toggleAttribute("data-valid", !message);
    });
  });
  inputs.tel.addEventListener("blur", () => {
    if (/^\d{9}$/.test(digits(inputs.tel.value))) inputs.tel.value = formatPhone(inputs.tel.value);
  });
  inputs.motivo.addEventListener("input", () => ($("[data-count]").textContent = inputs.motivo.value.length + "/400"));

  onAgendaUpdate(() => {
    useAgenda();
    if (state.step === 2) renderProfs();
    calendar.refresh();
  });
  onHoursUpdate(calendar.refresh);

  /* ---------- Abrir e fechar ---------- */

  function reset() {
    form.reset();
    Object.assign(state, { step: 1, esp: null, prof: "sem-preferencia", data: null, periodo: null, sending: false });
    form.style.display = "";
    if (success) success.style.display = "none";
    if (failure) failure.style.display = "none";
    $$("[data-step]", form).forEach((s) => (s.hidden = s.dataset.step !== "1"));
    Object.keys(inputs).forEach((name) => {
      setFieldError(name, "");
      const wrap = form.querySelector(`[data-field="${name}"]`);
      wrap.removeAttribute("data-valid");
      wrap.removeAttribute("data-touched");
    });
    $("[data-count]").textContent = "0/400";
  }

  function open(espSlug, profSlug) {
    if (state.open) return;
    if (state.step === 5) reset();

    // Vindo de uma especialidade, salta logo para o passo 2.
    const esp = specialty(espSlug);
    if (esp && !esp.breve) {
      state.esp = espSlug;
      state.prof = profSlug || "sem-preferencia";
      const input = form.querySelector(`input[data-slug="${espSlug}"][name="Especialidade"]`);
      if (input) input.checked = true;
      $$("[data-step]", form).forEach((s) => (s.hidden = s.dataset.step !== "2"));
      state.step = 2;
      renderProfs();
      calendar.render();
    }
    updateChrome();
    clearError();
    state.open = true;
    returnFocus = document.activeElement;
    drawer.setAttribute("aria-hidden", "false");
    closeMenu();
    stopScroll();
    document.documentElement.style.overflow = "hidden";

    if (motionOK()) {
      const phone = isPhone();
      gsap.killTweensOf([drawer, overlay]);
      gsap.set([drawer, overlay], { visibility: "visible" });
      gsap.to(overlay, { opacity: 1, duration: 0.6, ease: "power2.out" });
      gsap.fromTo(drawer, { xPercent: 100 }, { xPercent: 0, duration: phone ? 0.42 : 0.9, ease: "expo.out" });
      if (!phone) gsap.from(stepEl(state.step).children, { y: 24, autoAlpha: 0, duration: 0.8, stagger: 0.05, delay: 0.2, ease: "expo.out", clearProps: "all" });
    } else {
      drawer.style.visibility = overlay.style.visibility = "visible";
      overlay.style.opacity = 1;
    }
    setTimeout(() => state.open && focusTitle(stepEl(state.step)), motionOK() ? 450 : 60);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    drawer.setAttribute("aria-hidden", "true");
    startScroll();
    document.documentElement.style.overflow = "";
    if (motionOK()) {
      gsap.killTweensOf([drawer, overlay]);
      gsap.to(overlay, { opacity: 0, duration: 0.5 });
      gsap.to(drawer, { xPercent: 100, duration: 0.7, ease: "expo.inOut", onComplete: () => gsap.set([drawer, overlay], { visibility: "hidden" }) });
    } else drawer.style.visibility = overlay.style.visibility = "hidden";
    if (returnFocus && returnFocus.focus) returnFocus.focus({ preventScroll: true });
  }

  if (motionOK()) gsap.set(drawer, { xPercent: 100 });
  updateChrome();

  document.addEventListener(
    "click",
    (e) => {
      const trigger = e.target.closest("[data-book]");
      if (trigger) {
        e.preventDefault();
        e.stopPropagation();
        open(trigger.dataset.book || null, trigger.dataset.bookProf || null);
        return;
      }
      if (e.target.closest("[data-book-close], [data-book-done]")) {
        e.preventDefault();
        close();
      }
    },
    true,
  );
  overlay.addEventListener("click", close);

  // Escape fecha; Tab fica preso dentro da gaveta.
  document.addEventListener("keydown", (e) => {
    if (!state.open) return;
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const focusable = $$('button:not([disabled]),a[href],input:not([type="radio"]):not([type="hidden"]),input[type="radio"]:checked,textarea', drawer).filter(
      (el) => !el.closest("[hidden]") && el.getClientRects().length,
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const inside = drawer.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  });

  // ?marcar ou #marcar abre a gaveta depois da intro.
  if (/[?&#]marcar/.test(location.search + location.hash)) onReady(() => setTimeout(open, 400));
}
