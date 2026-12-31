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
  },
};

const state = {
  projects: [],
  activeIndex: 0,
  error: false,
  isTransitioning: false,
};

const els = {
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
};

let shell = null;
let resizeRaf = null;

function formatCounter(index, total) {
  return `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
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
  state.isTransitioning = false;
  els.track.querySelectorAll(".jewel-case").forEach((el) => {
    el.classList.remove("is-opening", "is-glitching");
  });
}

function handleCaseClick(index, item) {
  if (state.isTransitioning) return;

  if (index !== state.activeIndex) {
    resetInteractiveState();
    state.activeIndex = index;
    playTick();
    updateCoverFlowPositions();
    updateCaseAriaLabels();
    renderProject();
    return;
  }

  const project = state.projects[state.activeIndex];
  if (!project) return;

  if (project.status === "ready") {
    const targetUrl = project.path || project.url;
    if (!targetUrl) return;
    state.isTransitioning = true;
    playOpen();
    item.classList.add("is-opening");
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 340);
  } else {
    playGlitch();
    item.classList.remove("is-glitching");
    void item.offsetWidth;
    item.classList.add("is-glitching");
    els.desc.textContent = shell.t("unrecorded_disc");
  }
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

  const targetUrl = project.path || project.url;
  if (project.status === "ready" && targetUrl) {
    els.btnOpen.setAttribute("href", targetUrl);
    els.btnOpen.setAttribute("aria-disabled", "false");
    els.btnOpen.tabIndex = 0;
  } else {
    els.btnOpen.removeAttribute("href");
    els.btnOpen.setAttribute("aria-disabled", "true");
    els.btnOpen.tabIndex = -1;
  }
}

function navigate(delta) {
  if (state.projects.length <= 1 || state.isTransitioning) return;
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

  document.addEventListener("keydown", (e) => {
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
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true },
  );
  els.stage.addEventListener(
    "touchend",
    (e) => {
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
    },
  });

  window.addEventListener("pageshow", resetInteractiveState);
  setupEvents();
  loadProjects();
}

init();
