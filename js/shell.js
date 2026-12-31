import {
  isEnabled as isSfxEnabled,
  setEnabled as setSfxEnabled,
  playTick,
} from "./sfx.js";

const STORAGE_LANG_KEY = "anadooon_lang";

function readLang() {
  try {
    return localStorage.getItem(STORAGE_LANG_KEY) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}

export function initShell({ i18n, onLangChange } = {}) {
  let lang = readLang();

  const langButtons = document.querySelectorAll(".lang-btn");
  const i18nNodes = document.querySelectorAll("[data-i18n]");
  const ariaNodes = document.querySelectorAll("[data-i18n-aria-label]");
  const btnSfx = document.getElementById("btn-sfx");
  const sfxLabel = document.getElementById("sfx-label");
  const clockEl = document.getElementById("wii-clock");
  const dateEl = document.getElementById("wii-date");

  function syncSfxButton() {
    if (!btnSfx) return;
    const on = isSfxEnabled();
    btnSfx.setAttribute("aria-pressed", String(on));
    btnSfx.dataset.sfx = on ? "on" : "off";
    const text = on ? "SFX ON" : "SFX OFF";
    if (sfxLabel) sfxLabel.textContent = text;
    else btnSfx.textContent = text;
  }

  function updateClock() {
    if (!clockEl && !dateEl) return;
    const now = new Date();
    const locale = lang === "en" ? "en-US" : "es-ES";

    if (clockEl) {
      clockEl.textContent = now.toLocaleTimeString(locale, {
        hour: "numeric",
        minute: "2-digit",
      });
    }

    if (dateEl) {
      const weekday = now
        .toLocaleDateString(locale, { weekday: "short" })
        .replace(".", "");
      const capDay = weekday.charAt(0).toUpperCase() + weekday.slice(1);
      const d = String(now.getDate()).padStart(2, "0");
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const y = now.getFullYear();
      dateEl.textContent =
        lang === "en" ? `${capDay} ${m}/${d}/${y}` : `${capDay} ${d}/${m}/${y}`;
    }
  }

  function renderI18n() {
    const dict = i18n?.[lang] || {};
    document.documentElement.lang = lang;

    langButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
    });

    i18nNodes.forEach((node) => {
      const key = node.dataset.i18n;
      if (dict[key]) node.textContent = dict[key];
    });

    ariaNodes.forEach((node) => {
      const key = node.dataset.i18nAriaLabel;
      if (dict[key]) node.setAttribute("aria-label", dict[key]);
    });

    updateClock();
  }

  langButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextLang = btn.dataset.lang;
      if (nextLang && nextLang !== lang) {
        lang = nextLang;
        try {
          localStorage.setItem(STORAGE_LANG_KEY, lang);
        } catch {
          // Almacenamiento bloqueado
        }
        playTick();
        renderI18n();
        if (typeof onLangChange === "function") {
          onLangChange(lang);
        }
      }
    });
  });

  if (btnSfx) {
    btnSfx.addEventListener("click", () => {
      setSfxEnabled(!isSfxEnabled());
      syncSfxButton();
      if (isSfxEnabled()) playTick();
    });
  }

  renderI18n();
  syncSfxButton();
  setInterval(updateClock, 15000);

  return {
    getLang: () => lang,
    t: (key) => i18n?.[lang]?.[key] || "",
  };
}
