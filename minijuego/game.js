import {
  isEnabled as isSfxEnabled,
  setEnabled as setSfxEnabled,
  playTone,
  playTick,
  playPowerOff,
  playDeath,
  startMusic,
  stopMusic,
} from "../js/sfx.js";

const STORAGE_LANG_KEY = "anadooon_lang";
const STORAGE_HI_KEY = "anadooon_bitinvaders_hi";
const STORAGE_CRT_KEY = "anadooon_crt_mode";

const CRT_MODES = ["on", "low", "off"];

const I18N = {
  es: {
    portfolio: "Portfolio",
    exit_portfolio: "Salir al portfolio",
    start: "Comenzar",
    score: "PUNTOS",
    lives: "VIDAS",
    hi: "HI",
    hud_menu: "ESC · Menú",
    pause_title: "Pausa",
    resume: "Reanudar",
    restart: "Reiniciar",
    retry: "Reintentar",
    title_screen: "Pantalla de título",
    game_over: "Fin de partida",
    sfx_on: "Sonido: SÍ",
    sfx_off: "Sonido: NO",
    crt_on: "CRT: SÍ",
    crt_low: "CRT: BAJO",
    crt_off: "CRT: NO",
    fire: "DISPARO",
    key_space: "ESPACIO",
    ctrl_move: "Mover",
    ctrl_fire: "Disparar",
    ctrl_menu: "Menú",
  },
  en: {
    portfolio: "Portfolio",
    exit_portfolio: "Exit to portfolio",
    start: "Start",
    score: "SCORE",
    lives: "LIVES",
    hi: "HI",
    hud_menu: "ESC · Menu",
    pause_title: "Paused",
    resume: "Resume",
    restart: "Restart",
    retry: "Retry",
    title_screen: "Title screen",
    game_over: "Game Over",
    sfx_on: "Sound: ON",
    sfx_off: "Sound: OFF",
    crt_on: "CRT: ON",
    crt_low: "CRT: LOW",
    crt_off: "CRT: OFF",
    fire: "FIRE",
    key_space: "SPACE",
    ctrl_move: "Move",
    ctrl_fire: "Shoot",
    ctrl_menu: "Menu",
  },
};

function readStorage(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Almacenamiento bloqueado
  }
}

const lang = readStorage(STORAGE_LANG_KEY, "es") === "en" ? "en" : "es";
const dict = I18N[lang];
document.documentElement.lang = lang;

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
);

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const els = {
  crtScreen: document.getElementById("crt-screen"),
  scanlines: document.getElementById("crt-scanlines"),
  bannerScreen: document.getElementById("banner-screen"),
  btnBackPortfolio: document.getElementById("btn-back-portfolio"),
  btnBannerStart: document.getElementById("btn-banner-start"),
  txtKeySpace: document.getElementById("txt-key-space"),
  txtCtrlMove: document.getElementById("txt-ctrl-move"),
  txtCtrlFire: document.getElementById("txt-ctrl-fire"),
  txtCtrlMenu: document.getElementById("txt-ctrl-menu"),
  txtBannerHi: document.getElementById("txt-banner-hi"),
  hudBar: document.getElementById("hud-bar"),
  hudScore: document.getElementById("hud-score"),
  hudLives: document.getElementById("hud-lives"),
  hudHi: document.getElementById("hud-hi"),
  btnHudMenu: document.getElementById("btn-hud-menu"),
  pauseOverlay: document.getElementById("pause-overlay"),
  pauseTitle: document.getElementById("pause-title"),
  btnResume: document.getElementById("btn-resume"),
  btnRestart: document.getElementById("btn-restart"),
  btnToggleSfx: document.getElementById("btn-toggle-sfx"),
  btnToggleCrt: document.getElementById("btn-toggle-crt"),
  btnToTitle: document.getElementById("btn-to-title"),
  btnPausePortfolio: document.getElementById("btn-pause-portfolio"),
  gameoverOverlay: document.getElementById("gameover-overlay"),
  goTitle: document.getElementById("go-title"),
  goStats: document.getElementById("go-stats"),
  btnGoTitle: document.getElementById("btn-go-title"),
  btnGoPortfolio: document.getElementById("btn-go-portfolio"),
  btnGoRetry: document.getElementById("btn-go-retry"),
  touchControls: document.getElementById("touch-controls"),
  touchLeft: document.getElementById("touch-left"),
  touchRight: document.getElementById("touch-right"),
  touchFire: document.getElementById("touch-fire"),
};

const BUG_SPRITE = [
  [0, 1, 1, 0, 0, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 1, 1, 1, 1, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [0, 1, 0, 1, 1, 0, 1, 0],
  [1, 0, 0, 0, 0, 0, 0, 1],
];

const BUG_SPRITE_ALT = [
  [0, 1, 1, 0, 0, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 1, 1, 1, 1, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 1, 0, 0, 1, 0, 1],
  [0, 1, 0, 0, 0, 0, 1, 0],
];

const SHIP_SPRITE = [
  [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 2, 2, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

const BUNKER_TEMPLATE = [
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1],
];

/* Estrellas fijas para profundidad retro en negro/morado */
const STARS = [
  [42, 34, 2],
  [116, 78, 1],
  [190, 26, 2],
  [268, 92, 1],
  [352, 48, 2],
  [448, 22, 1],
  [526, 86, 2],
  [596, 40, 1],
  [78, 148, 1],
  [164, 182, 2],
  [292, 134, 1],
  [412, 168, 2],
  [510, 142, 1],
  [608, 198, 2],
  [96, 240, 1],
  [222, 268, 2],
  [380, 232, 1],
  [560, 256, 2],
  [148, 312, 1],
  [472, 304, 1],
];

const savedCrt = readStorage(STORAGE_CRT_KEY, "on");

const state = {
  mode: "banner", // 'banner' | 'playing' | 'paused' | 'gameover' | 'off'
  isPoweringOff: false,
  crtMode: CRT_MODES.includes(savedCrt) ? savedCrt : "on",
  score: 0,
  lives: 3,
  hi: Number(readStorage(STORAGE_HI_KEY, "0")) || 0,
  keys: { left: false, right: false },
  player: { x: 306, y: 322, w: 26, h: 12, speed: 4.2, invulnUntil: 0 },
  playerBullet: null,
  enemyBullets: [],
  enemies: [],
  bunkers: [],
  enemyDir: 1,
  lastFrameTime: performance.now(),
  pausedAt: 0,
  lastStepTime: 0,
  lastEnemyShotTime: 0,
};

function applyCrtMode() {
  els.scanlines.classList.toggle("is-low", state.crtMode === "low");
  els.scanlines.classList.toggle("is-off", state.crtMode === "off");
  const label =
    state.crtMode === "on"
      ? dict.crt_on
      : state.crtMode === "low"
        ? dict.crt_low
        : dict.crt_off;
  els.btnToggleCrt.textContent = label;
}

function applySfxText() {
  els.btnToggleSfx.textContent = isSfxEnabled() ? dict.sfx_on : dict.sfx_off;
}

function updateHud() {
  const hiText = `${dict.hi} ${String(state.hi).padStart(4, "0")}`;
  els.hudScore.textContent = `${dict.score} ${String(state.score).padStart(4, "0")}`;
  els.hudLives.textContent = `${dict.lives} ${state.lives}`;
  els.hudHi.textContent = hiText;
  els.txtBannerHi.textContent = hiText;
}

function setMode(nextMode) {
  state.mode = nextMode;
  state.keys.left = false;
  state.keys.right = false;

  els.bannerScreen.classList.toggle("is-hidden", nextMode !== "banner");
  els.hudBar.classList.toggle("is-hidden", nextMode === "banner");
  els.pauseOverlay.classList.toggle("is-hidden", nextMode !== "paused");
  els.gameoverOverlay.classList.toggle("is-hidden", nextMode !== "gameover");
  els.touchControls.classList.toggle("is-hidden", nextMode !== "playing");

  if (nextMode === "paused") {
    stopMusic();
    applySfxText();
    applyCrtMode();
    els.btnResume.focus();
  } else if (nextMode === "gameover") {
    stopMusic();
    els.goStats.textContent = `${dict.score} ${String(state.score).padStart(4, "0")} · ${dict.hi} ${String(state.hi).padStart(4, "0")}`;
    els.btnGoRetry.focus();
  } else if (nextMode === "banner") {
    stopMusic();
    updateHud();
  }
}

/* Animación de apagado CRT al salir al portfolio */
function exitToPortfolio(e) {
  if (e) e.preventDefault();
  if (state.isPoweringOff) return;
  state.isPoweringOff = true;
  state.mode = "off";
  stopMusic();
  playPowerOff();

  if (prefersReducedMotion.matches) {
    window.location.href = "../";
    return;
  }

  els.crtScreen.classList.add("is-powering-off");
  setTimeout(() => {
    window.location.href = "../";
  }, 520);
}

function createBunkers() {
  state.bunkers = [];
  const blockSize = 5;
  const count = 4;
  const bunkerW = BUNKER_TEMPLATE[0].length * blockSize;
  const spacing = (canvas.width - count * bunkerW) / (count + 1);
  const baseY = 258;

  for (let i = 0; i < count; i++) {
    const startX = Math.round(spacing + i * (bunkerW + spacing));
    for (let r = 0; r < BUNKER_TEMPLATE.length; r++) {
      for (let c = 0; c < BUNKER_TEMPLATE[r].length; c++) {
        if (BUNKER_TEMPLATE[r][c]) {
          state.bunkers.push({
            x: startX + c * blockSize,
            y: baseY + r * blockSize,
            w: blockSize,
            h: blockSize,
            alive: true,
          });
        }
      }
    }
  }
}

function createWave() {
  state.enemies = [];
  const rows = 4;
  const cols = 10;
  const startX = 94;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      state.enemies.push({
        x: startX + c * 46,
        y: 44 + r * 28,
        w: 24,
        h: 18,
        alive: true,
        accent: r === 0,
      });
    }
  }
  state.enemyDir = 1;
  const now = performance.now();
  state.lastStepTime = now;
  state.lastEnemyShotTime = now;
}

function startGame() {
  if (state.isPoweringOff) return;
  playTick();
  state.score = 0;
  state.lives = 3;
  state.playerBullet = null;
  state.enemyBullets = [];
  state.player.x = Math.round((canvas.width - state.player.w) / 2);
  state.player.invulnUntil = 0;
  state.lastFrameTime = performance.now();
  createBunkers();
  createWave();
  updateHud();
  setMode("playing");
  startMusic();
}

function togglePause() {
  if (state.mode === "playing") {
    playTick();
    state.pausedAt = performance.now();
    setMode("paused");
  } else if (state.mode === "paused") {
    playTick();
    const now = performance.now();
    const pauseDuration = state.pausedAt ? now - state.pausedAt : 0;
    state.lastStepTime = now;
    state.lastEnemyShotTime = now;
    state.lastFrameTime = now;
    if (state.player.invulnUntil > 0) {
      state.player.invulnUntil += pauseDuration;
    }
    setMode("playing");
    startMusic();
  }
}

function triggerGameOver() {
  if (state.score > state.hi) {
    state.hi = state.score;
    saveStorage(STORAGE_HI_KEY, state.hi);
  }
  updateHud();
  stopMusic();
  playDeath();
  setMode("gameover");
}

function shoot() {
  if (state.mode !== "playing" || state.playerBullet) return;
  state.playerBullet = {
    x: state.player.x + Math.floor(state.player.w / 2) - 2,
    y: state.player.y - 8,
    w: 4,
    h: 10,
    speed: 5.4,
  };
  playTone(720, 0.06, "square", 320);
}

function getStepInterval() {
  const aliveCount = state.enemies.filter((e) => e.alive).length;
  const total = state.enemies.length || 40;
  return 120 + (aliveCount / total) * 520;
}

function spawnEnemyBullet(now) {
  if (now - state.lastEnemyShotTime < 1050) return;
  state.lastEnemyShotTime = now;

  const bottomByCol = new Map();
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const colKey = Math.round(enemy.x / 40);
    const existing = bottomByCol.get(colKey);
    if (!existing || enemy.y > existing.y) bottomByCol.set(colKey, enemy);
  }

  const shooters = Array.from(bottomByCol.values());
  if (shooters.length === 0) return;
  const shooter = shooters[Math.floor(Math.random() * shooters.length)];

  state.enemyBullets.push({
    x: shooter.x + Math.floor(shooter.w / 2) - 1,
    y: shooter.y + shooter.h + 2,
    w: 3,
    h: 9,
    speed: 2.8,
  });
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
  );
}

function update(now) {
  const dt = Math.min((now - state.lastFrameTime) / 16.6667, 3);
  state.lastFrameTime = now;

  if (state.mode !== "playing") return;

  if (state.keys.left) state.player.x -= state.player.speed * dt;
  if (state.keys.right) state.player.x += state.player.speed * dt;
  state.player.x = Math.max(
    20,
    Math.min(canvas.width - state.player.w - 20, state.player.x),
  );

  if (state.playerBullet) {
    state.playerBullet.y -= state.playerBullet.speed * dt;
    if (state.playerBullet.y < -12) {
      state.playerBullet = null;
    } else {
      for (const block of state.bunkers) {
        if (block.alive && rectsOverlap(state.playerBullet, block)) {
          block.alive = false;
          state.playerBullet = null;
          break;
        }
      }
    }
  }

  if (state.playerBullet) {
    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      if (rectsOverlap(state.playerBullet, enemy)) {
        enemy.alive = false;
        state.playerBullet = null;
        state.score += enemy.accent ? 20 : 10;
        if (state.score > state.hi) {
          state.hi = state.score;
          saveStorage(STORAGE_HI_KEY, state.hi);
        }
        updateHud();
        playTone(440, 0.05, "square", 160);
        break;
      }
    }
  }

  if (now - state.lastStepTime >= getStepInterval()) {
    state.lastStepTime = now;
    let hitEdge = false;
    const stepX = 12;

    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const nextX = enemy.x + state.enemyDir * stepX;
      if (nextX <= 20 || nextX + enemy.w >= canvas.width - 20) {
        hitEdge = true;
        break;
      }
    }

    if (hitEdge) {
      state.enemyDir *= -1;
      for (const enemy of state.enemies) {
        if (!enemy.alive) continue;
        enemy.y += 12;
        if (enemy.y + enemy.h >= state.player.y) {
          triggerGameOver();
          return;
        }
        for (const block of state.bunkers) {
          if (block.alive && rectsOverlap(enemy, block)) block.alive = false;
        }
      }
    } else {
      for (const enemy of state.enemies) {
        if (!enemy.alive) continue;
        enemy.x += state.enemyDir * stepX;
      }
    }
  }

  spawnEnemyBullet(now);

  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const bullet = state.enemyBullets[i];
    bullet.y += bullet.speed * dt;

    if (bullet.y > canvas.height) {
      state.enemyBullets.splice(i, 1);
      continue;
    }

    let hitBunker = false;
    for (const block of state.bunkers) {
      if (block.alive && rectsOverlap(bullet, block)) {
        block.alive = false;
        hitBunker = true;
        break;
      }
    }
    if (hitBunker) {
      state.enemyBullets.splice(i, 1);
      continue;
    }

    if (now >= state.player.invulnUntil && rectsOverlap(bullet, state.player)) {
      state.enemyBullets.splice(i, 1);
      state.lives -= 1;
      updateHud();
      if (state.lives <= 0) {
        triggerGameOver();
        return;
      }
      playTone(140, 0.16, "sawtooth", 70);
      state.player.x = Math.round((canvas.width - state.player.w) / 2);
      state.player.invulnUntil = now + 1200;
    }
  }

  if (state.enemies.every((e) => !e.alive)) {
    state.enemyBullets = [];
    state.playerBullet = null;
    createWave();
  }
}

function drawSprite(sprite, x, y, px, color) {
  ctx.fillStyle = color;
  for (let r = 0; r < sprite.length; r++) {
    for (let c = 0; c < sprite[r].length; c++) {
      if (sprite[r][c]) {
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    }
  }
}

function drawStars(now) {
  const pulse = Math.floor(now / 700);
  STARS.forEach(([sx, sy, sz], i) => {
    ctx.fillStyle =
      (i + pulse) % 4 === 0
        ? "rgba(180, 145, 210, 0.45)"
        : "rgba(242, 240, 236, 0.16)";
    ctx.fillRect(sx, sy, sz, sz);
  });
}

function drawAttractScene(now) {
  const reduced = prefersReducedMotion.matches;
  const shift = reduced ? 0 : Math.round(Math.sin(now / 1200) * 28);
  const frame = reduced
    ? BUG_SPRITE
    : Math.floor(now / 520) % 2 === 0
      ? BUG_SPRITE
      : BUG_SPRITE_ALT;

  // Formación arcade limpia en la parte superior del CRT
  const cols = 8;
  const rows = 3;
  const startX = 118 + shift;
  const startY = 48;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color =
        r === 0 ? "#b491d2" : r === 1 ? "#f2f0ec" : "rgba(242, 240, 236, 0.62)";
      drawSprite(frame, startX + c * 52, startY + r * 30, 3, color);
    }
  }

  // Disparo decorativo vertical sutil
  if (!reduced) {
    const beamY = 148 - ((now * 0.08) % 90);
    ctx.fillStyle = "rgba(180, 145, 210, 0.55)";
    ctx.fillRect(318, beamY, 3, 12);
  }
}

function draw(now) {
  ctx.fillStyle = "#111110";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Resplandor morado muy contenido en el centro superior
  const glow = ctx.createRadialGradient(320, 100, 10, 320, 110, 310);
  glow.addColorStop(0, "rgba(180, 145, 210, 0.14)");
  glow.addColorStop(1, "rgba(17, 17, 16, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawStars(now);

  if (state.mode === "banner") {
    drawAttractScene(now);
    return;
  }

  // Escudos
  ctx.fillStyle = "#b491d2";
  for (const block of state.bunkers) {
    if (block.alive) ctx.fillRect(block.x, block.y, block.w, block.h);
  }

  // Nave
  const isBlinking =
    now < state.player.invulnUntil && Math.floor(now / 100) % 2 === 0;
  if (!isBlinking) {
    const px = 2;
    for (let r = 0; r < SHIP_SPRITE.length; r++) {
      for (let c = 0; c < SHIP_SPRITE[r].length; c++) {
        const cell = SHIP_SPRITE[r][c];
        if (!cell) continue;
        ctx.fillStyle = cell === 2 ? "#b491d2" : "#f2f0ec";
        ctx.fillRect(state.player.x + c * px, state.player.y + r * px, px, px);
      }
    }
  }

  // Disparo jugador
  if (state.playerBullet) {
    ctx.fillStyle = "#b491d2";
    ctx.fillRect(
      state.playerBullet.x,
      state.playerBullet.y,
      state.playerBullet.w,
      state.playerBullet.h,
    );
  }

  // Disparos enemigos
  ctx.fillStyle = "#f2f0ec";
  for (const bullet of state.enemyBullets) {
    const offset = Math.floor(bullet.y / 6) % 2 === 0 ? -1 : 1;
    ctx.fillRect(bullet.x + offset, bullet.y, bullet.w, 5);
    ctx.fillRect(bullet.x - offset, bullet.y + 4, bullet.w, 5);
  }

  // Enemigos
  const enemyFrame =
    Math.floor(now / 450) % 2 === 0 ? BUG_SPRITE : BUG_SPRITE_ALT;
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    drawSprite(
      enemyFrame,
      enemy.x,
      enemy.y,
      3,
      enemy.accent ? "#b491d2" : "#f2f0ec",
    );
  }
}

function loop(now) {
  update(now);
  draw(now);
  requestAnimationFrame(loop);
}

/* Eventos */
document.addEventListener("keydown", (e) => {
  if (state.isPoweringOff) return;

  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    if (!e.repeat && (state.mode === "playing" || state.mode === "paused")) {
      e.preventDefault();
      togglePause();
    }
    return;
  }

  if (state.mode === "banner" && (e.key === " " || e.key === "Enter")) {
    if (document.activeElement?.tagName !== "A") {
      e.preventDefault();
      startGame();
    }
    return;
  }

  if (state.mode === "gameover" && (e.key === " " || e.key === "Enter")) {
    const tag = document.activeElement?.tagName;
    if (tag !== "A" && tag !== "BUTTON") {
      e.preventDefault();
      startGame();
    }
    return;
  }

  if (state.mode === "playing") {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A")
      state.keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D")
      state.keys.right = true;
    if (e.key === " ") {
      e.preventDefault();
      shoot();
    }
  }
});

document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A")
    state.keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D")
    state.keys.right = false;
});

els.btnBannerStart.addEventListener("click", startGame);
els.btnHudMenu.addEventListener("click", togglePause);
els.btnResume.addEventListener("click", togglePause);
els.btnRestart.addEventListener("click", startGame);
els.btnGoRetry.addEventListener("click", startGame);

els.btnToTitle.addEventListener("click", () => {
  playTick();
  setMode("banner");
});

els.btnGoTitle.addEventListener("click", () => {
  playTick();
  setMode("banner");
});

els.btnBackPortfolio.addEventListener("click", exitToPortfolio);
els.btnPausePortfolio.addEventListener("click", exitToPortfolio);
els.btnGoPortfolio.addEventListener("click", exitToPortfolio);

els.btnToggleSfx.addEventListener("click", () => {
  setSfxEnabled(!isSfxEnabled());
  applySfxText();
  if (isSfxEnabled()) playTick();
});

els.btnToggleCrt.addEventListener("click", () => {
  const nextIdx = (CRT_MODES.indexOf(state.crtMode) + 1) % CRT_MODES.length;
  state.crtMode = CRT_MODES[nextIdx];
  saveStorage(STORAGE_CRT_KEY, state.crtMode);
  applyCrtMode();
  playTick();
});

const bindTouch = (el, key) => {
  el.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      state.keys[key] = true;
    },
    { passive: false },
  );
  const stop = (e) => {
    e.preventDefault();
    state.keys[key] = false;
  };
  el.addEventListener("touchend", stop, { passive: false });
  el.addEventListener("touchcancel", stop, { passive: false });
};
bindTouch(els.touchLeft, "left");
bindTouch(els.touchRight, "right");
els.touchFire.addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    shoot();
  },
  { passive: false },
);

window.addEventListener("pageshow", () => {
  state.isPoweringOff = false;
  els.crtScreen.classList.remove("is-powering-off");
  if (state.mode === "off") setMode("banner");
});

// Init textos según idioma
els.btnBackPortfolio.textContent = dict.portfolio;
els.btnGoPortfolio.textContent = dict.portfolio;
els.btnPausePortfolio.textContent = dict.exit_portfolio;
els.btnBannerStart.textContent = dict.start;
els.btnHudMenu.textContent = dict.hud_menu;
els.pauseTitle.textContent = dict.pause_title;
els.btnResume.textContent = dict.resume;
els.btnRestart.textContent = dict.restart;
els.btnGoRetry.textContent = dict.retry;
els.btnToTitle.textContent = dict.title_screen;
els.btnGoTitle.textContent = dict.title_screen;
els.goTitle.textContent = dict.game_over;
els.touchFire.textContent = dict.fire;
els.txtKeySpace.textContent = dict.key_space;
els.txtCtrlMove.textContent = dict.ctrl_move;
els.txtCtrlFire.textContent = dict.ctrl_fire;
els.txtCtrlMenu.textContent = dict.ctrl_menu;

applySfxText();
applyCrtMode();
updateHud();
setMode("banner");
requestAnimationFrame(loop);
