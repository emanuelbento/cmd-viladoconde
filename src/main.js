// CMD · Centro Médico e Dentário de Vila do Conde
// Ponto de entrada único, carregado em todas as páginas. Cada módulo só atua se encontrar os seus elementos.
// A ordem importa: primeiro o que muda o DOM (para não haver saltos), depois o comportamento, por fim a intro.

import { initSmoothScroll, requestRefresh } from "./lib/motion.js";
import { loadClosures } from "./data/hours.js";
import { loadAgenda } from "./data/agenda.js";

import { prepareDom, initLinks, initA11y, initLegalToc, initSchema } from "./global/content.js";
import { cloneBrandMono, initTransitions } from "./global/transitions.js";
import { initNav } from "./global/nav.js";
import { initOpenStatus } from "./global/open-status.js";
import { addCursorLabels, initCursor } from "./global/cursor.js";
import { initWeightText } from "./global/weight-text.js";
import { initCookies } from "./global/cookies.js";
import { initScrollEffects } from "./global/scroll-effects.js";
import { initBooking } from "./booking/drawer.js";

import { initSpecialtiesList, initSpecialtyDetail } from "./sections/specialties.js";
import { initCaseCards, initCaseDetail, initBeforeAfter, initPathSteps, initJourneys } from "./sections/cases.js";
import { initProfile } from "./sections/profile.js";
import { initFilters } from "./sections/filters.js";
import { initTeamView } from "./sections/team-view.js";
import { initLogoWalls } from "./sections/logo-wall.js";
import { initCascadeGalleries } from "./sections/cascade-gallery.js";
import { initTestimonials } from "./sections/testimonials.js";
import { initCasesIndex } from "./sections/cases-index.js";
import { initContacts } from "./sections/contacts.js";

import { initHero } from "./home/hero.js";
import { initHeroGL } from "./home/hero-gl.js";
import { initSignature } from "./home/signature.js";
import { initHomeJourneys } from "./home/journeys.js";
import { initTeamArc } from "./home/team-arc.js";

/** Um módulo com erro não pode parar os restantes. */
const safely = (name, fn) => {
  try {
    return fn();
  } catch (error) {
    console.error(`cmd: ${name}`, error);
  }
};

function start() {
  safely("dom", prepareDom);
  safely("scroll", initSmoothScroll);
  safely("horário", loadClosures);
  safely("agenda", loadAgenda);
  const brand = safely("monograma", cloneBrandMono);

  // Conteúdo das páginas do CMS (antes dos filtros, rótulos e efeitos que leem esse conteúdo).
  safely("especialidades", initSpecialtiesList);
  safely("especialidade", initSpecialtyDetail);
  safely("caso", initCaseDetail);
  safely("casos", initCaseCards);
  safely("perfil", initProfile);
  safely("ligações", initLinks);
  safely("acessibilidade", initA11y);

  // Interface comum.
  safely("navbar", initNav);
  safely("estado do horário", initOpenStatus);
  safely("rótulos do cursor", addCursorLabels);
  safely("cursor", initCursor);
  safely("peso dos títulos", initWeightText);
  safely("cookies", initCookies);
  safely("marcação", () => initBooking(brand));

  // Secções.
  safely("filtros", initFilters);
  safely("equipa", initTeamView);
  safely("parceiros", initLogoWalls);
  safely("galeria", initCascadeGalleries);
  safely("avaliações", initTestimonials);
  safely("índice de casos", initCasesIndex);
  safely("antes e depois", initBeforeAfter);
  safely("etapas do caso", initPathSteps);
  safely("percursos", initJourneys);
  safely("contactos", initContacts);
  safely("índice legal", initLegalToc);
  safely("dados estruturados", initSchema);

  // Home.
  safely("hero", initHero);
  safely("hero webgl", initHeroGL);
  safely("assinatura", initSignature);
  safely("percursos da home", initHomeJourneys);
  safely("arco da equipa", initTeamArc);

  // Efeitos de scroll e, por fim, a intro (loader ou cortina), que marca a página como pronta.
  safely("efeitos de scroll", initScrollEffects);
  safely("intro", initTransitions);

  // As posições dos triggers mudam quando as fontes e as imagens chegam.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(requestRefresh);
  if (document.readyState === "complete") requestRefresh();
  else addEventListener("load", requestRefresh, { once: true });
}

// TEMPORÁRIO durante a migração: o interruptor ?next=1 escolhe entre o código antigo e este.
if (window.CMD_NEXT !== false) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
