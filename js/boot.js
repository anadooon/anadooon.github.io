(() => {
  const CONFIG = {
    storageKey: "anadooon_boot_seen",
    langStorageKey: "anadooon_lang",
    durationMs: 4500,
    hintDelayMs: 650,
    fadeOutMs: 360,
  };

  const BOOT_TEXT = {
    es: {
      aria: "Aviso de inicio",
      title: "AVISO - ANTES DE EMPEZAR",
      lines: [
        "ANTES DE NAVEGAR, SIÉNTATE CÓMODO,",
        "DESACTIVA EL MODO SERIO Y TEN EN CUENTA",
        "QUE ALGÚN PROYECTO PUEDE SEGUIR A MEDIAS.",
      ],
      onlineLabel: "También disponible en",
      onlineUrl: "github.com/anadooon",
      hint: "Pulsa cualquier tecla o haz clic para continuar",
    },
    en: {
      aria: "Startup notice",
      title: "NOTICE - BEFORE YOU START",
      lines: [
        "BEFORE BROWSING, GET COMFORTABLE,",
        "TURN OFF SERIOUS MODE AND NOTE THAT",
        "SOME PROJECTS MAY STILL BE IN PROGRESS.",
      ],
      onlineLabel: "Also online at",
      onlineUrl: "github.com/anadooon",
      hint: "Press any key or click to continue",
    },
  };

  function hasSeenBoot() {
    try {
      return window.sessionStorage.getItem(CONFIG.storageKey) === "1";
    } catch {
      return false;
    }
  }

  function markBootSeen() {
    try {
      window.sessionStorage.setItem(CONFIG.storageKey, "1");
    } catch {
      /* sessionStorage no disponible */
    }
  }

  function readSavedLang(root) {
    try {
      const saved = window.localStorage.getItem(CONFIG.langStorageKey);
      if (saved === "en" || saved === "es") return saved;
    } catch {
      /* localStorage no disponible */
    }
    return (root.lang || "es").toLowerCase().startsWith("en") ? "en" : "es";
  }

  if (hasSeenBoot()) return;

  const root = document.documentElement;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  root.classList.add("wii-boot-pending");

  let mounted = false;
  let dismissed = false;
  let overlay = null;
  let hintTimer = null;
  let autoTimer = null;
  let removeTimer = null;

  function dismiss() {
    if (dismissed) return;
    dismissed = true;

    clearTimeout(hintTimer);
    clearTimeout(autoTimer);
    window.removeEventListener("keydown", onKeyDown, true);
    markBootSeen();

    root.classList.remove("wii-boot-pending");

    if (!overlay) return;
    overlay.classList.add("is-leaving");

    const delay = reducedMotion.matches ? 0 : CONFIG.fadeOutMs;
    removeTimer = setTimeout(() => {
      overlay.remove();
      overlay = null;
      clearTimeout(removeTimer);
    }, delay);
  }

  function onKeyDown(e) {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      /^F\d+$/.test(e.key) ||
      e.repeat
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    dismiss();
  }

  function mount() {
    if (mounted) return;
    mounted = true;

    if (!document.body) {
      dismiss();
      return;
    }

    const lang = readSavedLang(root);
    const copy = BOOT_TEXT[lang];

    overlay = document.createElement("div");
    overlay.className = "wii-boot-overlay";
    overlay.lang = lang;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", copy.aria);

    const content = document.createElement("div");
    content.className = "wii-boot-content";

    const heading = document.createElement("div");
    heading.className = "wii-boot-heading";
    heading.innerHTML =
      '<svg class="wii-boot-icon" viewBox="0 0 36 32" aria-hidden="true">' +
      '<path d="M15.4 2.3a3 3 0 0 1 5.2 0l14 24.7A3 3 0 0 1 32 31.5H4A3 3 0 0 1 1.4 27L15.4 2.3z" fill="#dcd07a"/>' +
      '<rect x="16.2" y="10.2" width="3.6" height="11.2" rx="1.2" fill="#0b0b0c"/>' +
      '<circle cx="18" cy="25.5" r="2.1" fill="#0b0b0c"/>' +
      "</svg>";

    const title = document.createElement("h1");
    title.className = "wii-boot-title";
    title.textContent = copy.title;
    heading.appendChild(title);

    const body = document.createElement("p");
    body.className = "wii-boot-body";
    copy.lines.forEach((line, idx) => {
      if (idx > 0) body.appendChild(document.createElement("br"));
      body.appendChild(document.createTextNode(line));
    });

    const meta = document.createElement("div");
    meta.className = "wii-boot-meta";

    const online = document.createElement("span");
    online.className = "wii-boot-online";
    online.textContent = copy.onlineLabel;

    const url = document.createElement("span");
    url.className = "wii-boot-url";
    url.textContent = copy.onlineUrl;

    meta.append(online, url);
    content.append(heading, body, meta);

    const hint = document.createElement("span");
    hint.className = "wii-boot-hint";
    hint.textContent = copy.hint;

    overlay.append(content, hint);
    overlay.addEventListener("click", dismiss);
    window.addEventListener("keydown", onKeyDown, true);

    document.body.appendChild(overlay);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (overlay) overlay.classList.add("is-visible");
      });
    });

    hintTimer = setTimeout(
      () => {
        if (overlay) overlay.classList.add("show-hint");
      },
      reducedMotion.matches ? 0 : CONFIG.hintDelayMs,
    );

    autoTimer = setTimeout(dismiss, CONFIG.durationMs);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
