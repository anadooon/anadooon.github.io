import { playTick, playOpen, playGlitch } from "./sfx.js";
import { initShell } from "./shell.js";

const I18N = {
  es: {
    skip_content: "Saltar al contenido",
    orb_aria: "anadooon — Inicio",
    mail_aria: "Enviar correo a anadooon@duck.com",
    nav_projects: "Proyectos",
    nav_minigame: "Minijuego",
    nav_about: "Sobre mí",
    loading: "Cargando proyectos...",
    empty: "No hay proyectos disponibles.",
    load_error: "Error al cargar projects.json.",
    unrecorded_disc: "Disco sin grabar — próximamente",
    open_disc_aria: "Abrir proyecto:",
    select_disc_aria: "Seleccionar proyecto:",
    empty_disc_aria: "Disco vacío:",
    prev: "Anterior",
    next: "Siguiente",
    open_project: "Abrir",
    channel_back: "Volver",
    channel_tag_prefix: "PROYECTO",
    channel_no_repo: "Sin repositorio público",
  },
  en: {
    skip_content: "Skip to content",
    orb_aria: "anadooon — Home",
    mail_aria: "Send email to anadooon@duck.com",
    nav_projects: "Projects",
    nav_minigame: "Minigame",
    nav_about: "About",
    loading: "Loading projects...",
    empty: "No projects available.",
    load_error: "Failed to load projects.json.",
    unrecorded_disc: "Unrecorded disc — coming soon",
    open_disc_aria: "Open project:",
    select_disc_aria: "Select project:",
    empty_disc_aria: "Empty disc:",
    prev: "Previous",
    next: "Next",
    open_project: "Open",
    channel_back: "Back",
    channel_tag_prefix: "PROJECT",
    channel_no_repo: "No public repository",
  },
};

const state = {
  projects: [],
  activeIndex: 0,
  error: false,
  isTransitioning: false,
  isChannelOpen: false,
  channelProject: null,
};

const els = {
  shell: document.getElementById("cf-shell"),
  stage: document.getElementById("stage"),
  track: document.getElementById("coverflow-track"),
  stagePrev: document.getElementById("stage-prev"),
  stageNext: document.getElementById("stage-next"),
  counter: document.getElementById("inspector-counter"),
  year: document.getElementById("inspector-year"),
  tags: document.getElementById("inspector-tags"),
  title: document.getElementById("inspector-title"),
  desc: document.getElementById("inspector-desc"),
  btnOpen: document.getElementById("btn-open"),
  chOverlay: document.getElementById("ch-overlay"),
  chBg: document.getElementById("ch-bg"),
  chTag: document.getElementById("ch-tag"),
  chCoverFrame: document.getElementById("ch-cover-frame"),
  chTitle: document.getElementById("ch-title"),
  chDesc: document.getElementById("ch-desc"),
  chTags: document.getElementById("ch-tags"),
  chBack: document.getElementById("ch-back"),
  chGithub: document.getElementById("ch-github"),
  chOpen: document.getElementById("ch-open"),
};

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
);

let shell = null;
let resizeRaf = null;
let openTimer = null;
let closeTimer = null;
let lastFocusedEl = null;

function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
}

function getProjectOpenUrl(project) {
  return project?.path || project?.url || "";
}

function getProjectGithubUrl(project) {
  const raw = (project?.github || project?.repo || "").trim();
  return /^https?:\/\//i.test(raw) ? raw : "";
}

function isProjectReady(project) {
  return (
    project?.status === "ready" &&
    Boolean(getProjectOpenUrl(project) || getProjectGithubUrl(project))
  );
}

function createCdrFallback(project) {
  const wrap = document.createElement("div");
  wrap.className = "jewel-cdr-fallback";

  const ring = document.createElement("div");
  ring.className = "jewel-cdr-ring";
  const hub = document.createElement("div");
  hub.className = "jewel-cdr-hub";
  ring.appendChild(hub);

  const label = document.createElement("span");
  label.className = "jewel-cdr-label";
  label.textContent = project.title || "CD-R";

  const sub = document.createElement("span");
  sub.className = "jewel-cdr-sub";
  sub.textContent = project.status === "empty" ? "700MB // EMPTY" : "CD-R";

  wrap.append(ring, label, sub);
  return wrap;
}

function updateCaseAriaLabels() {
  els.track.querySelectorAll(".jewel-case").forEach((item, index) => {
    const project = state.projects[index];
    if (!project) return;
    const isActive = index === state.activeIndex;
    const title = project.title || "CD-R";

    if (project.status !== "ready") {
      item.setAttribute("aria-label", `${shell.t("empty_disc_aria")} ${title}`);
    } else if (isActive) {
      item.setAttribute("aria-label", `${shell.t("open_disc_aria")} ${title}`);
    } else {
      item.setAttribute(
        "aria-label",
        `${shell.t("select_disc_aria")} ${title}`,
      );
    }

    if (isActive) item.setAttribute("aria-current", "true");
    else item.removeAttribute("aria-current");
  });
}

function buildCoverFlow() {
  els.track.innerHTML = "";

  state.projects.forEach((project, index) => {
    const item = document.createElement("div");
    item.className = "jewel-case";
    item.dataset.index = String(index);
    item.tabIndex = 0;
    item.setAttribute("role", "button");

    const disc = document.createElement("div");
    disc.className = "jewel-disc";

    const body = document.createElement("div");
    body.className = "jewel-body";

    const front = document.createElement("div");
    front.className = "jewel-front";

    const spine = document.createElement("div");
    spine.className = "jewel-spine";

    const cover = document.createElement("div");
    cover.className = "jewel-cover";

    if (project.cover) {
      const img = document.createElement("img");
      img.className = "cover-img";
      img.src = project.cover;
      img.alt = project.title || "";
      img.decoding = "async";
      img.loading = "eager";
      img.addEventListener("error", () => {
        img.remove();
        cover.insertBefore(createCdrFallback(project), cover.firstChild);
      });
      cover.appendChild(img);
    } else {
      cover.appendChild(createCdrFallback(project));
    }

    const sheen = document.createElement("div");
    sheen.className = "jewel-sheen";
    cover.appendChild(sheen);

    front.append(spine, cover);

    const back = document.createElement("div");
    back.className = "jewel-back";
    const sideLeft = document.createElement("div");
    sideLeft.className = "jewel-side-left";
    const sideRight = document.createElement("div");
    sideRight.className = "jewel-side-right";
    const sideTop = document.createElement("div");
    sideTop.className = "jewel-side-top";
    const sideBottom = document.createElement("div");
    sideBottom.className = "jewel-side-bottom";

    body.append(front, back, sideLeft, sideRight, sideTop, sideBottom);

    /* Reflejo real con la portada o CD-R fallback */
    const reflection = document.createElement("div");
    reflection.className = "jewel-reflection";
    reflection.setAttribute("aria-hidden", "true");
    const reflectionInner = document.createElement("div");
    reflectionInner.className = "jewel-reflection-inner";

    const refSpine = document.createElement("div");
    refSpine.className = "jewel-spine";
    reflectionInner.appendChild(refSpine);

    if (project.cover) {
      const refImg = document.createElement("img");
      refImg.className = "cover-img";
      refImg.src = project.cover;
      refImg.alt = "";
      refImg.decoding = "async";
      refImg.addEventListener("error", () => {
        refImg.remove();
        reflectionInner.appendChild(createCdrFallback(project));
      });
      reflectionInner.appendChild(refImg);
    } else {
      reflectionInner.appendChild(createCdrFallback(project));
    }

    reflection.appendChild(reflectionInner);

    item.append(disc, body, reflection);
    item.addEventListener("click", () => {
      item.blur();
      handleCaseClick(index, item);
    });
    item.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
        e.preventDefault();
        handleCaseClick(index, item);
      }
    });

    els.track.appendChild(item);
  });

  updateCoverFlowPositions();
  updateCaseAriaLabels();
}

function updateCoverFlowPositions() {
  const items = els.track.querySelectorAll(".jewel-case");
  const w = els.track.getBoundingClientRect().width || 320;
  const firstOffset = Math.round(w * 0.94);
  const stepOffset = Math.round(w * 0.34);

  items.forEach((item, index) => {
    const offset = index - state.activeIndex;
    const abs = Math.abs(offset);

    if (offset === 0) {
      item.classList.add("is-active");
      item.style.transform =
        "translateX(0px) translateZ(110px) rotateY(0deg) scale(1)";
      item.style.zIndex = "30";
      item.style.opacity = "1";
    } else {
      item.classList.remove("is-active");
      const dir = offset > 0 ? 1 : -1;
      const tx = dir * (firstOffset + (abs - 1) * stepOffset);
      const tz = -Math.min(abs * 75, 300);
      const ry = -dir * Math.min(54 + (abs - 1) * 2, 62);
      item.style.transform = `translateX(${tx}px) translateZ(${tz}px) rotateY(${ry}deg) scale(0.9)`;
      item.style.zIndex = String(25 - abs);
      item.style.opacity =
        abs === 1 ? "0.82" : abs === 2 ? "0.58" : abs <= 4 ? "0.36" : "0";
    }
  });
}

function resetInteractiveState() {
  if (openTimer) {
    clearTimeout(openTimer);
    openTimer = null;
  }
  state.isTransitioning = false;
  els.track.querySelectorAll(".jewel-case").forEach((el) => {
    el.classList.remove("is-opening", "is-glitching");
  });
}

function populateChannel(project) {
  const lang = shell.getLang();
  els.chTag.textContent = `${shell.t("channel_tag_prefix")} · ${project.year || "—"}`;
  els.chTitle.textContent = project.title || "—";
  els.chDesc.textContent =
    project.description?.[lang] || project.description?.es || "";

  els.chTags.innerHTML = "";
  (project.tags || []).forEach((tag) => {
    const li = document.createElement("li");
    li.textContent = tag;
    els.chTags.appendChild(li);
  });

  els.chBg.innerHTML = "";
  els.chCoverFrame.innerHTML = "";

  const bgSrc = (project.background || "").trim();
  if (bgSrc) {
    const bgImg = document.createElement("img");
    bgImg.src = bgSrc;
    bgImg.alt = "";
    bgImg.decoding = "async";
    bgImg.addEventListener("error", () => bgImg.remove());
    els.chBg.appendChild(bgImg);
  }

  const coverSrc = (project.cover || "").trim();
  if (coverSrc) {
    const coverImg = document.createElement("img");
    coverImg.className = "ch-cover-img";
    coverImg.src = coverSrc;
    coverImg.alt = project.title || "";
    coverImg.decoding = "async";
    coverImg.addEventListener("error", () => {
      coverImg.remove();
      els.chCoverFrame.appendChild(createCdrFallback(project));
    });
    els.chCoverFrame.appendChild(coverImg);
  } else {
    els.chCoverFrame.appendChild(createCdrFallback(project));
  }

  const githubUrl = getProjectGithubUrl(project);
  if (githubUrl) {
    els.chGithub.setAttribute("href", githubUrl);
    els.chGithub.setAttribute("aria-disabled", "false");
    els.chGithub.removeAttribute("title");
    els.chGithub.tabIndex = 0;
  } else {
    els.chGithub.removeAttribute("href");
    els.chGithub.setAttribute("aria-disabled", "true");
    els.chGithub.setAttribute("title", shell.t("channel_no_repo"));
    els.chGithub.tabIndex = -1;
  }

  const openUrl = getProjectOpenUrl(project);
  if (openUrl) {
    els.chOpen.setAttribute("href", openUrl);
    els.chOpen.setAttribute("aria-disabled", "false");
    els.chOpen.tabIndex = 0;
  } else {
    els.chOpen.removeAttribute("href");
    els.chOpen.setAttribute("aria-disabled", "true");
    els.chOpen.tabIndex = -1;
  }
}

function openChannelScreen(project) {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }

  state.isTransitioning = false;
  state.isChannelOpen = true;
  state.channelProject = project;
  lastFocusedEl = document.activeElement;

  populateChannel(project);

  if (els.shell) els.shell.inert = true;
  els.chOverlay.classList.remove("is-hidden");
  void els.chOverlay.offsetWidth;
  els.chOverlay.classList.add("is-open");

  if (els.chOpen.getAttribute("aria-disabled") === "false") {
    els.chOpen.focus();
  } else if (els.chGithub.getAttribute("aria-disabled") === "false") {
    els.chGithub.focus();
  } else {
    els.chBack.focus();
  }
}

function closeChannelScreen() {
  if (!state.isChannelOpen) return;

  playTick();
  state.isChannelOpen = false;
  els.chOverlay.classList.remove("is-open");
  if (els.shell) els.shell.inert = false;
  resetInteractiveState();

  const finishClose = () => {
    if (state.isChannelOpen) return;
    els.chOverlay.classList.add("is-hidden");
    state.channelProject = null;
    closeTimer = null;

    if (lastFocusedEl && document.contains(lastFocusedEl)) {
      lastFocusedEl.focus();
    } else {
      const activeItem = els.track.querySelector(".jewel-case.is-active");
      if (activeItem) activeItem.focus();
    }
    lastFocusedEl = null;
  };

  if (prefersReducedMotion.matches) {
    finishClose();
  } else {
    closeTimer = setTimeout(finishClose, 200);
  }
}

function openChannelWithTransition(index, item) {
  if (state.isTransitioning || state.isChannelOpen) return;

  const project = state.projects[index];
  if (!project) return;

  if (isProjectReady(project)) {
    state.isTransitioning = true;
    playOpen();
    if (item) item.classList.add("is-opening");
    const delay = prefersReducedMotion.matches || !item ? 0 : 280;
    openTimer = setTimeout(() => {
      openTimer = null;
      openChannelScreen(project);
    }, delay);
  } else {
    playGlitch();
    if (item) {
      item.classList.remove("is-glitching");
      void item.offsetWidth;
      item.classList.add("is-glitching");
    }
    els.desc.textContent = shell.t("unrecorded_disc");
  }
}

function handleCaseClick(index, item) {
  if (state.isTransitioning || state.isChannelOpen) return;

  if (index !== state.activeIndex) {
    resetInteractiveState();
    state.activeIndex = index;
    playTick();
    updateCoverFlowPositions();
    updateCaseAriaLabels();
    renderProject();
    return;
  }

  openChannelWithTransition(index, item);
}

function renderProject() {
  const lang = shell.getLang();

  if (state.error || state.projects.length === 0) {
    els.counter.textContent = "00 / 00";
    els.year.textContent = "—";
    els.tags.innerHTML = "";
    els.title.textContent = "—";
    els.desc.textContent = state.error
      ? shell.t("load_error")
      : shell.t("empty");
    els.stagePrev.disabled = true;
    els.stageNext.disabled = true;
    els.btnOpen.removeAttribute("href");
    els.btnOpen.setAttribute("aria-disabled", "true");
    els.btnOpen.tabIndex = -1;
    return;
  }

  const project = state.projects[state.activeIndex];
  els.counter.textContent = formatCounter(
    state.activeIndex,
    state.projects.length,
  );
  els.year.textContent = project.year || "—";
  els.title.textContent = project.title;
  els.desc.textContent =
    project.description?.[lang] || project.description?.es || "";

  els.tags.innerHTML = "";
  (project.tags || []).forEach((tag) => {
    const li = document.createElement("li");
    li.textContent = tag;
    els.tags.appendChild(li);
  });

  const hasMultiple = state.projects.length > 1;
  els.stagePrev.disabled = !hasMultiple;
  els.stageNext.disabled = !hasMultiple;

  const targetUrl = getProjectOpenUrl(project);
  if (isProjectReady(project)) {
    els.btnOpen.setAttribute("href", targetUrl || getProjectGithubUrl(project));
    els.btnOpen.setAttribute("aria-disabled", "false");
    els.btnOpen.tabIndex = 0;
  } else {
    els.btnOpen.removeAttribute("href");
    els.btnOpen.setAttribute("aria-disabled", "true");
    els.btnOpen.tabIndex = -1;
  }
}

function navigate(delta) {
  if (
    state.projects.length <= 1 ||
    state.isTransitioning ||
    state.isChannelOpen
  ) {
    return;
  }
  resetInteractiveState();
  state.activeIndex =
    (state.activeIndex + delta + state.projects.length) % state.projects.length;
  playTick();
  updateCoverFlowPositions();
  updateCaseAriaLabels();
  renderProject();
}

async function loadProjects() {
  try {
    const response = await fetch("./projects.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    state.projects = Array.isArray(data) ? data : [];
    const readyIndex = state.projects.findIndex((p) => p.status === "ready");
    state.activeIndex = readyIndex >= 0 ? readyIndex : 0;
    state.error = false;
  } catch {
    state.projects = [];
    state.error = true;
  }

  buildCoverFlow();
  renderProject();
}

function setupEvents() {
  els.stagePrev.addEventListener("click", () => navigate(-1));
  els.stageNext.addEventListener("click", () => navigate(1));

  els.btnOpen.addEventListener("click", (e) => {
    if (els.btnOpen.getAttribute("aria-disabled") === "true") {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    const activeItem = els.track.querySelector(".jewel-case.is-active");
    openChannelWithTransition(state.activeIndex, activeItem);
  });

  els.chBack.addEventListener("click", closeChannelScreen);

  els.chOverlay.addEventListener("click", (e) => {
    if (e.target === els.chOverlay) closeChannelScreen();
  });

  els.chGithub.addEventListener("click", (e) => {
    if (els.chGithub.getAttribute("aria-disabled") === "true") {
      e.preventDefault();
      return;
    }
    playOpen();
  });

  els.chOpen.addEventListener("click", (e) => {
    if (els.chOpen.getAttribute("aria-disabled") === "true") {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    const href = els.chOpen.getAttribute("href");
    if (!href) return;
    e.preventDefault();
    playOpen();
    setTimeout(
      () => {
        window.location.href = href;
      },
      prefersReducedMotion.matches ? 0 : 220,
    );
  });

  document.addEventListener("keydown", (e) => {
    if (state.isChannelOpen) {
      if (e.key === "Escape") {
        e.preventDefault();
        closeChannelScreen();
      } else if (e.key === "Tab") {
        const focusable = Array.from(
          els.chOverlay.querySelectorAll(
            'button:not([disabled]), a[href]:not([aria-disabled="true"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") navigate(-1);
    else if (e.key === "ArrowRight") navigate(1);
  });

  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(updateCoverFlowPositions);
  });

  let wheelLock = false;
  els.stage.addEventListener(
    "wheel",
    (e) => {
      if (state.isChannelOpen) return;
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 12 || wheelLock) return;
      e.preventDefault();
      wheelLock = true;
      navigate(delta > 0 ? 1 : -1);
      setTimeout(() => {
        wheelLock = false;
      }, 200);
    },
    { passive: false },
  );

  let touchStartX = 0;
  els.stage.addEventListener(
    "touchstart",
    (e) => {
      if (state.isChannelOpen) return;
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true },
  );
  els.stage.addEventListener(
    "touchend",
    (e) => {
      if (state.isChannelOpen) return;
      const diff = touchStartX - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 40) navigate(diff > 0 ? 1 : -1);
    },
    { passive: true },
  );
}

function init() {
  shell = initShell({
    i18n: I18N,
    onLangChange: () => {
      updateCaseAriaLabels();
      renderProject();
      if (state.isChannelOpen && state.channelProject) {
        populateChannel(state.channelProject);
      }
    },
  });

  window.addEventListener("pageshow", resetInteractiveState);
  setupEvents();
  loadProjects();
}

init();
