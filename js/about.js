import { playTick } from "./sfx.js";
import { initShell } from "./shell.js";

const I18N = {
  es: {
    skip_content: "Saltar al contenido",
    orb_aria: "anadooon — Inicio",
    mail_aria: "Enviar correo a anadooon@duck.com",
    nav_about: "Sobre mí",
    nav_projects: "Proyectos",
    nav_minigame: "Minijuego",
    location: "España",
    subtitle:
      "Técnico en Sistemas Microinformáticos y Redes (SMR) · Cursando Desarrollo de Aplicaciones Web (DAW)",
    ch_projects_title: "Proyectos",
    ch_projects_sub: "Cover Flow · CD 3D",
    ch_minigame_title: "Bit Invaders",
    ch_minigame_sub: "Arcade CRT",
    tech_label: "Stack & Herramientas",
    copy: "Copiar",
    copied: "Copiado",
    copied_announce: "Correo copiado al portapapeles",
  },
  en: {
    skip_content: "Skip to content",
    orb_aria: "anadooon — Home",
    mail_aria: "Send email to anadooon@duck.com",
    nav_about: "About",
    nav_projects: "Projects",
    nav_minigame: "Minigame",
    location: "Spain",
    subtitle:
      "Microcomputer Systems & Networks Technician (SMR) · Studying Web Application Development (DAW)",
    ch_projects_title: "Projects",
    ch_projects_sub: "Cover Flow · 3D CD",
    ch_minigame_title: "Bit Invaders",
    ch_minigame_sub: "Arcade CRT",
    tech_label: "Stack & Tools",
    copy: "Copy",
    copied: "Copied",
    copied_announce: "Email copied to clipboard",
  },
};

const TECHS = [
  { name: "HTML5", url: "https://cdn.simpleicons.org/html5" },
  { name: "CSS3", url: "https://cdn.simpleicons.org/css" },
  { name: "JavaScript", url: "https://cdn.simpleicons.org/javascript" },
  {
    name: "Java",
    url: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-plain.svg",
  },
  { name: "PHP", url: "https://cdn.simpleicons.org/php" },
  { name: "Python", url: "https://cdn.simpleicons.org/python" },
  { name: "SQL / MySQL", url: "https://cdn.simpleicons.org/mysql" },
  { name: "Linux", url: "https://cdn.simpleicons.org/linux" },
  {
    name: "Windows",
    url: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/windows11/windows11-original.svg",
  },
  { name: "Git", url: "https://cdn.simpleicons.org/git" },
  { name: "GitHub", url: "https://cdn.simpleicons.org/github" },
  { name: "Bash", url: "https://cdn.simpleicons.org/gnubash" },
  {
    name: "VS Code",
    url: "https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/vscode/vscode-plain.svg",
  },
];

const els = {
  btnCopyEmail: document.getElementById("btn-copy-email"),
  copyStatus: document.getElementById("copy-status"),
  marqueeTrack: document.getElementById("marquee-track"),
};

let copyTimer = null;

function renderMarquee() {
  const buildGroup = (ariaHidden = false) => {
    const group = document.createElement("div");
    group.className = "marquee-group";
    if (ariaHidden) group.setAttribute("aria-hidden", "true");

    TECHS.forEach((tech) => {
      const item = document.createElement("span");
      item.className = "tech-pill";

      const icon = document.createElement("span");
      icon.className = "tech-icon";
      icon.style.webkitMaskImage = `url(${tech.url})`;
      icon.style.maskImage = `url(${tech.url})`;
      icon.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.textContent = tech.name;

      item.append(icon, label);
      group.appendChild(item);
    });
    return group;
  };

  els.marqueeTrack.append(buildGroup(false), buildGroup(true));
}

function init() {
  const shell = initShell({
    i18n: I18N,
    onLangChange: () => {
      if (els.btnCopyEmail?.classList.contains("is-copied")) {
        els.btnCopyEmail.textContent = shell.t("copied");
      }
    },
  });

  renderMarquee();

  els.btnCopyEmail.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText("anadooon@duck.com");
    } catch {
      const temp = document.createElement("textarea");
      temp.value = "anadooon@duck.com";
      temp.setAttribute("readonly", "");
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
    }

    playTick();
    els.btnCopyEmail.classList.add("is-copied");
    els.btnCopyEmail.textContent = shell.t("copied");
    if (els.copyStatus) els.copyStatus.textContent = shell.t("copied_announce");

    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      els.btnCopyEmail.classList.remove("is-copied");
      els.btnCopyEmail.textContent = shell.t("copy");
      if (els.copyStatus) els.copyStatus.textContent = "";
    }, 1800);
  });
}

init();
