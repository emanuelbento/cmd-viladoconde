// Aviso de cookies e consentimento.
// O Analytics só carrega depois de "Aceitar todos". Sem escolha ou com "Só essenciais" não há pedidos à Google.
// A escolha expira ao fim de 180 dias e o aviso volta a aparecer.

import { $ } from "../lib/dom.js";
import { gsap, motionOK, onReady } from "../lib/motion.js";

const KEY = "cmd_consent";
const TIME_KEY = "cmd_consent_ts";
const MAX_AGE = 180 * 24 * 60 * 60 * 1000;
const GA_ID = (window.CMD_GA_ID || "").trim();

const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sem localStorage */
  }
};

function expireOldChoice() {
  try {
    const t = +localStorage.getItem(TIME_KEY) || 0;
    if (read(KEY) && (!t || Date.now() - t > MAX_AGE)) {
      localStorage.removeItem(KEY);
      localStorage.removeItem(TIME_KEY);
    }
  } catch {
    /* sem localStorage */
  }
}

/* ---------- Google Analytics com Consent Mode ---------- */

window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}
window.gtag = window.gtag || gtag;

let analyticsLoaded = false;

function loadAnalytics() {
  if (analyticsLoaded || !GA_ID) return;
  analyticsLoaded = true;
  window["ga-disable-" + GA_ID] = false;
  gtag("consent", "update", { analytics_storage: "granted" });
  gtag("js", new Date());
  gtag("config", GA_ID, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_ID);
  document.head.appendChild(s);
}

function clearAnalytics() {
  if (GA_ID) window["ga-disable-" + GA_ID] = true;
  gtag("consent", "update", { analytics_storage: "denied" });
  const host = location.hostname.split(".");
  document.cookie
    .split(";")
    .map((c) => c.split("=")[0].trim())
    .filter((n) => /^_ga|^_gid|^_gat/.test(n))
    .forEach((name) => {
      for (let i = 0; i < host.length - 1; i++) {
        const domain = host.slice(i).join(".");
        document.cookie = `${name}=;Max-Age=0;path=/;domain=.${domain}`;
        document.cookie = `${name}=;Max-Age=0;path=/;domain=${domain}`;
      }
      document.cookie = `${name}=;Max-Age=0;path=/`;
    });
}

/* ---------- Aviso ---------- */

export function initCookies() {
  expireOldChoice();
  gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    functionality_storage: "granted",
    security_storage: "granted",
    wait_for_update: 500,
  });
  if (read(KEY) === "todos") loadAnalytics();
  else clearAnalytics();

  const banner = $("[data-cookie]");

  const show = () => {
    if (!banner) return;
    banner.style.display = "flex";
    if (motionOK()) gsap.fromTo(banner, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1, ease: "expo.out" });
  };

  const hide = () => {
    const done = () => (banner.style.display = "none");
    if (motionOK()) gsap.to(banner, { y: 30, autoAlpha: 0, duration: 0.5, ease: "power2.in", onComplete: done });
    else done();
  };

  document.addEventListener("click", (e) => {
    const choice = e.target.closest("[data-cookie-choice]");
    if (!choice) return;
    e.preventDefault();
    write(KEY, choice.dataset.cookieChoice);
    write(TIME_KEY, String(Date.now()));
    if (choice.dataset.cookieChoice === "todos") loadAnalytics();
    else clearAnalytics();
    if (banner && banner.contains(choice)) hide();
  });

  // "Gerir cookies" no footer e na política reabre o aviso.
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-cookie-open]")) return;
    e.preventDefault();
    show();
  });

  // Primeira visita: o aviso entra depois da intro.
  onReady(() => {
    if (!read(KEY)) setTimeout(show, motionOK() ? 1600 : 0);
  });
}
