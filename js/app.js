import { isEnabled as isSfxEnabled, setEnabled as setSfxEnabled, playTick, playOpen, playGlitch } from './sfx.js';

const STORAGE_LANG_KEY = 'lab_lang';

const I18N = {
  es: {
    nav_projects: 'Proyectos',
    nav_minigame: 'Minijuego',
    nav_about: 'Sobre mí',
    loading: 'Cargando proyectos...',
    empty: 'No hay proyectos disponibles.',
    load_error: 'Error al cargar projects.json.',
    unrecorded_disc: 'Disco sin grabar — próximamente',
    prev: 'Anterior',
    next: 'Siguiente',
    open_project: 'Abrir proyecto',
    footer_note: 'Archivo estático'
  },
  en: {
    nav_projects: 'Projects',
    nav_minigame: 'Minigame',
    nav_about: 'About',
    loading: 'Loading projects...',
    empty: 'No projects available.',
    load_error: 'Failed to load projects.json.',
    unrecorded_disc: 'Unrecorded disc — coming soon',
    prev: 'Previous',
    next: 'Next',
    open_project: 'Open project',
    footer_note: 'Static archive'
  }
};

const state = {
  lang: getInitialLang(),
  projects: [],
  activeIndex: 0,
  error: false,
  isTransitioning: false
};

const els = {
  langButtons: document.querySelectorAll('.lang-btn'),
  i18nNodes: document.querySelectorAll('[data-i18n]'),
  stage: document.getElementById('stage'),
  track: document.getElementById('coverflow-track'),
  stagePrev: document.getElementById('stage-prev'),
  stageNext: document.getElementById('stage-next'),
  btnSfx: document.getElementById('btn-sfx'),
  counter: document.getElementById('inspector-counter'),
  year: document.getElementById('inspector-year'),
  tags: document.getElementById('inspector-tags'),
  title: document.getElementById('inspector-title'),
  desc: document.getElementById('inspector-desc'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  btnOpen: document.getElementById('btn-open')
};

function getInitialLang() {
  const saved = localStorage.getItem(STORAGE_LANG_KEY);
  return saved === 'en' || saved === 'es' ? saved : 'es';
}

function setLang(lang) {
  state.lang = lang;
  localStorage.setItem(STORAGE_LANG_KEY, lang);
  document.documentElement.lang = lang;
  renderI18n();
  renderProject();
}

function renderI18n() {
  const dict = I18N[state.lang];
  els.langButtons.forEach((btn) => {
    const isActive = btn.dataset.lang === state.lang;
    btn.setAttribute('aria-pressed', String(isActive));
  });

  els.i18nNodes.forEach((node) => {
    const key = node.dataset.i18n;
    if (dict[key]) {
      node.textContent = dict[key];
    }
  });
}

function formatCounter(index, total) {
  const cur = String(index + 1).padStart(2, '0');
  const max = String(total).padStart(2, '0');
  return `${cur} / ${max}`;
}

function createCdrFallback(project) {
  const wrap = document.createElement('div');
  wrap.className = 'jewel-cdr-fallback';

  const ring = document.createElement('div');
  ring.className = 'jewel-cdr-ring';
  const hub = document.createElement('div');
  hub.className = 'jewel-cdr-hub';
  ring.appendChild(hub);

  const label = document.createElement('span');
  label.className = 'jewel-cdr-label';
  label.textContent = project.title || 'CD-R';

  const sub = document.createElement('span');
  sub.className = 'jewel-cdr-sub';
  sub.textContent = project.status === 'empty' ? '700MB // EMPTY' : 'CD-R';

  wrap.append(ring, label, sub);
  return wrap;
}

function buildCoverFlow() {
  els.track.innerHTML = '';

  state.projects.forEach((project, index) => {
    const item = document.createElement('div');
    item.className = 'jewel-case';
    item.dataset.index = String(index);
    item.tabIndex = 0;

    const disc = document.createElement('div');
    disc.className = 'jewel-disc';

    const body = document.createElement('div');
    body.className = 'jewel-body';

    const front = document.createElement('div');
    front.className = 'jewel-front';

    const spine = document.createElement('div');
    spine.className = 'jewel-spine';

    const cover = document.createElement('div');
    cover.className = 'jewel-cover';

    if (project.cover) {
      const img = document.createElement('img');
      img.className = 'cover-img';
      img.src = project.cover;
      img.alt = project.title || '';
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.style.display = 'none';
        cover.insertBefore(createCdrFallback(project), cover.firstChild);
      });
      cover.appendChild(img);
    } else {
      cover.appendChild(createCdrFallback(project));
    }

    const sheen = document.createElement('div');
    sheen.className = 'jewel-sheen';
    cover.appendChild(sheen);

    front.append(spine, cover);

    const back = document.createElement('div');
    back.className = 'jewel-back';
    const sideLeft = document.createElement('div');
    sideLeft.className = 'jewel-side-left';
    const sideRight = document.createElement('div');
    sideRight.className = 'jewel-side-right';
    const sideTop = document.createElement('div');
    sideTop.className = 'jewel-side-top';
    const sideBottom = document.createElement('div');
    sideBottom.className = 'jewel-side-bottom';

    body.append(front, back, sideLeft, sideRight, sideTop, sideBottom);

    const reflection = document.createElement('div');
    reflection.className = 'jewel-reflection';
    const reflectionInner = document.createElement('div');
    reflectionInner.className = 'jewel-reflection-inner';
    reflection.appendChild(reflectionInner);

    item.append(disc, body, reflection);
    item.addEventListener('click', () => {
      item.blur();
      handleDiscClick(index, item);
    });
    els.track.appendChild(item);
  });

  updateCoverFlowPositions();
}

function updateCoverFlowPositions() {
  const items = els.track.querySelectorAll('.jewel-case');
  const isMobile = window.innerWidth <= 640;
  const baseOffset = isMobile ? 160 : 300;
  const stepOffset = isMobile ? 75 : 120;

  items.forEach((item, index) => {
    const offset = index - state.activeIndex;
    const absOffset = Math.abs(offset);

    if (offset === 0) {
      item.classList.add('is-active');
      item.style.transform = 'translateX(0px) translateZ(90px) rotateY(0deg) scale(1)';
      item.style.zIndex = '20';
      item.style.opacity = '1';
    } else {
      item.classList.remove('is-active');
      const dir = offset > 0 ? 1 : -1;
      const translateX = dir * (baseOffset + (absOffset - 1) * stepOffset);
      const translateZ = -Math.min(absOffset * 160, 320);
      const rotateY = -dir * 48;
      item.style.transform = `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(0.84)`;
      item.style.zIndex = String(15 - absOffset);
      item.style.opacity = absOffset === 1 ? '0.55' : '0.25';
    }
  });
}

function resetInteractiveState() {
  state.isTransitioning = false;
  els.track.querySelectorAll('.jewel-case').forEach((el) => {
    el.classList.remove('is-opening', 'is-glitching');
  });
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
}

function handleDiscClick(index, item) {
  if (state.isTransitioning) return;

  if (index !== state.activeIndex) {
    resetInteractiveState();
    state.activeIndex = index;
    playTick();
    updateCoverFlowPositions();
    renderProject();
    return;
  }

  const project = state.projects[state.activeIndex];
  if (!project) return;

  if (project.status === 'ready') {
    const targetUrl = project.path || project.url;
    if (!targetUrl) return;
    state.isTransitioning = true;
    playOpen();
    item.classList.add('is-opening');
    setTimeout(() => {
      window.location.href = targetUrl;
    }, 340);
  } else {
    playGlitch();
    item.classList.remove('is-glitching');
    void item.offsetWidth;
    item.classList.add('is-glitching');
    els.desc.textContent = I18N[state.lang].unrecorded_disc;
  }
}

function renderProject() {
  const dict = I18N[state.lang];
  const inspector = document.getElementById('inspector');
  if (inspector) {
    inspector.classList.remove('is-updating');
    void inspector.offsetWidth;
    inspector.classList.add('is-updating');
  }

  if (state.error || state.projects.length === 0) {
    els.counter.textContent = '00 / 00';
    els.year.textContent = '—';
    els.tags.innerHTML = '';
    els.title.textContent = '—';
    els.desc.textContent = state.error ? dict.load_error : dict.empty;
    els.btnPrev.disabled = true;
    els.btnNext.disabled = true;
    els.stagePrev.disabled = true;
    els.stageNext.disabled = true;
    els.btnOpen.setAttribute('aria-disabled', 'true');
    els.btnOpen.setAttribute('href', '#');
    return;
  }

  const project = state.projects[state.activeIndex];
  els.counter.textContent = formatCounter(state.activeIndex, state.projects.length);
  els.year.textContent = project.year || '—';
  els.title.textContent = project.title;
  els.desc.textContent = project.description?.[state.lang] || project.description?.es || '';

  els.tags.innerHTML = '';
  (project.tags || []).forEach((tag) => {
    const li = document.createElement('li');
    li.textContent = tag;
    els.tags.appendChild(li);
  });

  const hasMultiple = state.projects.length > 1;
  els.btnPrev.disabled = !hasMultiple;
  els.btnNext.disabled = !hasMultiple;
  els.stagePrev.disabled = !hasMultiple;
  els.stageNext.disabled = !hasMultiple;

  const targetUrl = project.path || project.url;
  if (project.status === 'ready' && targetUrl) {
    els.btnOpen.setAttribute('href', targetUrl);
    els.btnOpen.setAttribute('aria-disabled', 'false');
  } else {
    els.btnOpen.setAttribute('href', '#');
    els.btnOpen.setAttribute('aria-disabled', 'true');
  }
}

function navigate(delta) {
  if (state.projects.length <= 1 || state.isTransitioning) return;
  resetInteractiveState();
  const total = state.projects.length;
  state.activeIndex = (state.activeIndex + delta + total) % total;
  playTick();
  updateCoverFlowPositions();
  renderProject();
}

async function loadProjects() {
  try {
    const response = await fetch('./projects.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    state.projects = Array.isArray(data) ? data : [];
    const readyIndex = state.projects.findIndex((p) => p.status === 'ready');
    state.activeIndex = readyIndex >= 0 ? readyIndex : 0;
    state.error = false;
  } catch {
    state.projects = [];
    state.error = true;
  }

  buildCoverFlow();
  renderProject();
}

function setupNavigationEvents() {
  els.btnPrev.addEventListener('click', () => navigate(-1));
  els.btnNext.addEventListener('click', () => navigate(1));
  els.stagePrev.addEventListener('click', () => navigate(-1));
  els.stageNext.addEventListener('click', () => navigate(1));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      navigate(-1);
    } else if (e.key === 'ArrowRight') {
      navigate(1);
    }
  });

  let wheelLock = false;
  els.stage.addEventListener(
    'wheel',
    (e) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 12 || wheelLock) return;
      e.preventDefault();
      wheelLock = true;
      navigate(delta > 0 ? 1 : -1);
      setTimeout(() => {
        wheelLock = false;
      }, 220);
    },
    { passive: false }
  );

  let touchStartX = 0;
  els.stage.addEventListener(
    'touchstart',
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );

  els.stage.addEventListener(
    'touchend',
    (e) => {
      const diff = touchStartX - e.changedTouches[0].clientX;
      if (Math.abs(diff) > 40) {
        navigate(diff > 0 ? 1 : -1);
      }
    },
    { passive: true }
  );
}

function init() {
  document.documentElement.lang = state.lang;
  renderI18n();

  els.langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      if (lang && lang !== state.lang) {
        setLang(lang);
      }
    });
  });

  els.btnSfx.addEventListener('click', () => {
    const next = !isSfxEnabled();
    setSfxEnabled(next);
    els.btnSfx.setAttribute('aria-pressed', String(next));
    els.btnSfx.textContent = next ? 'SFX: ON' : 'SFX: OFF';
  });

  window.addEventListener('pageshow', resetInteractiveState);

  setupNavigationEvents();
  loadProjects();
}

init();
