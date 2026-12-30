import { isEnabled as isSfxEnabled, setEnabled as setSfxEnabled, playTick } from './sfx.js';

const STORAGE_LANG_KEY = 'lab_lang';

const I18N = {
  es: {
    nav_about: 'Sobre mí',
    nav_projects: 'Proyectos',
    nav_minigame: 'Minijuego',
    location: 'España',
    subtitle: 'Técnico en Sistemas Microinformáticos y Redes (SMR) · Cursando Desarrollo de Aplicaciones Web (DAW)',
    tech_label: 'Stack & Herramientas',
    contact_label: 'Contacto',
    copy: 'Copiar',
    copied: 'Copiado',
    quick_projects: 'Ver proyectos →',
    quick_minigame: 'CRT // Bit Invaders →',
    footer_note: 'Archivo estático'
  },
  en: {
    nav_about: 'About',
    nav_projects: 'Projects',
    nav_minigame: 'Minigame',
    location: 'Spain',
    subtitle: 'Microcomputer Systems & Networks Technician (SMR) · Studying Web Application Development (DAW)',
    tech_label: 'Stack & Tools',
    contact_label: 'Contact',
    copy: 'Copy',
    copied: 'Copied',
    quick_projects: 'View projects →',
    quick_minigame: 'CRT // Bit Invaders →',
    footer_note: 'Static archive'
  }
};

const TECHS = [
  { name: 'HTML5', url: 'https://cdn.simpleicons.org/html5' },
  { name: 'CSS3', url: 'https://cdn.simpleicons.org/css' },
  { name: 'JavaScript', url: 'https://cdn.simpleicons.org/javascript' },
  { name: 'Java', url: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-plain.svg' },
  { name: 'PHP', url: 'https://cdn.simpleicons.org/php' },
  { name: 'Python', url: 'https://cdn.simpleicons.org/python' },
  { name: 'SQL / MySQL', url: 'https://cdn.simpleicons.org/mysql' },
  { name: 'Linux', url: 'https://cdn.simpleicons.org/linux' },
  { name: 'Windows', url: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/windows11/windows11-original.svg' },
  { name: 'Git', url: 'https://cdn.simpleicons.org/git' },
  { name: 'GitHub', url: 'https://cdn.simpleicons.org/github' },
  { name: 'Bash', url: 'https://cdn.simpleicons.org/gnubash' },
  { name: 'VS Code', url: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vscode/vscode-plain.svg' }
];

let lang = localStorage.getItem(STORAGE_LANG_KEY) === 'en' ? 'en' : 'es';

const els = {
  langButtons: document.querySelectorAll('.lang-btn'),
  i18nNodes: document.querySelectorAll('[data-i18n]'),
  btnSfx: document.getElementById('btn-sfx'),
  btnCopyEmail: document.getElementById('btn-copy-email'),
  marqueeTrack: document.getElementById('marquee-track')
};

function renderI18n() {
  const dict = I18N[lang];
  document.documentElement.lang = lang;

  els.langButtons.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  });

  els.i18nNodes.forEach((node) => {
    const key = node.dataset.i18n;
    if (dict[key]) {
      node.textContent = dict[key];
    }
  });
}

function renderMarquee() {
  const buildGroup = (ariaHidden = false) => {
    const group = document.createElement('div');
    group.className = 'marquee-group';
    if (ariaHidden) group.setAttribute('aria-hidden', 'true');

    TECHS.forEach((tech) => {
      const item = document.createElement('span');
      item.className = 'tech-pill';

      const icon = document.createElement('span');
      icon.className = 'tech-icon';
      icon.style.webkitMaskImage = `url(${tech.url})`;
      icon.style.maskImage = `url(${tech.url})`;
      icon.setAttribute('aria-hidden', 'true');

      const label = document.createElement('span');
      label.textContent = tech.name;

      item.append(icon, label);
      group.appendChild(item);
    });
    return group;
  };

  els.marqueeTrack.append(buildGroup(false), buildGroup(true));
}

function init() {
  renderI18n();
  renderMarquee();

  els.langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.dataset.lang;
      if (nextLang && nextLang !== lang) {
        lang = nextLang;
        localStorage.setItem(STORAGE_LANG_KEY, lang);
        playTick();
        renderI18n();
      }
    });
  });

  els.btnSfx.addEventListener('click', () => {
    const next = !isSfxEnabled();
    setSfxEnabled(next);
    els.btnSfx.setAttribute('aria-pressed', String(next));
    els.btnSfx.textContent = next ? 'SFX: ON' : 'SFX: OFF';
  });

  els.btnCopyEmail.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('anadooon@duck.com');
      playTick();
      els.btnCopyEmail.textContent = I18N[lang].copied;
      setTimeout(() => {
        els.btnCopyEmail.textContent = I18N[lang].copy;
      }, 1500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  });
}

init();
