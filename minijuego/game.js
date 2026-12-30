const STORAGE_LANG_KEY = 'lab_lang';
const STORAGE_HI_KEY = 'lab_bitinvaders_hi';

const I18N = {
  es: {
    start: 'START',
    restart: 'REINTENTAR',
    prompt_start: 'Pulsa ESPACIO o START',
    game_over: 'GAME OVER',
    score: 'SCORE',
    lives: 'VIDAS',
    hi: 'HI',
    vol_on: 'VOL: ON',
    vol_off: 'VOL: OFF',
    crt_on: 'CRT: ON',
    crt_low: 'CRT: LOW'
  },
  en: {
    start: 'START',
    restart: 'RETRY',
    prompt_start: 'Press SPACE or START',
    game_over: 'GAME OVER',
    score: 'SCORE',
    lives: 'LIVES',
    hi: 'HI',
    vol_on: 'VOL: ON',
    vol_off: 'VOL: OFF',
    crt_on: 'CRT: ON',
    crt_low: 'CRT: LOW'
  }
};

const lang = localStorage.getItem(STORAGE_LANG_KEY) === 'en' ? 'en' : 'es';
const dict = I18N[lang];
document.documentElement.lang = lang;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const els = {
  screenWrap: document.getElementById('crt-screen-wrap'),
  scanlines: document.getElementById('crt-scanlines'),
  led: document.getElementById('crt-led'),
  hudScore: document.getElementById('hud-score'),
  hudLives: document.getElementById('hud-lives'),
  hudHi: document.getElementById('hud-hi'),
  overlay: document.getElementById('crt-overlay'),
  overlayTitle: document.getElementById('overlay-title'),
  overlaySub: document.getElementById('overlay-sub'),
  btnStart: document.getElementById('btn-start'),
  btnPower: document.getElementById('btn-power'),
  btnVol: document.getElementById('btn-vol'),
  btnScan: document.getElementById('btn-scan'),
  btnReset: document.getElementById('btn-reset'),
  touchLeft: document.getElementById('touch-left'),
  touchRight: document.getElementById('touch-right'),
  touchFire: document.getElementById('touch-fire')
};

// 8-bit Web Audio
let audioCtx = null;
let sfxEnabled = false;

function playTone(freq, duration, type = 'square', endFreq = null) {
  if (!sfxEnabled) return;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

// Sprites
const BUG_SPRITE = [
  [0, 1, 1, 0, 0, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 1, 1, 1, 1, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1],
  [0, 1, 0, 1, 1, 0, 1, 0],
  [1, 0, 0, 0, 0, 0, 0, 1]
];

// 13x6 player ship (3px per pixel = 39x18)
const SHIP_SPRITE = [
  [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 2, 2, 2, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0],
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
];

// 11x7 bunker template (4px per block = 44x28)
const BUNKER_TEMPLATE = [
  [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1]
];

const state = {
  running: false,
  gameOver: false,
  score: 0,
  lives: 3,
  hi: Number(localStorage.getItem(STORAGE_HI_KEY)) || 0,
  keys: { left: false, right: false },
  player: { x: 227, y: 324, w: 26, h: 12, speed: 3.4, invulnUntil: 0 },
  playerBullet: null,
  enemyBullets: [],
  enemies: [],
  bunkers: [],
  enemyDir: 1,
  lastStepTime: 0,
  lastEnemyShotTime: 0,
  crtStrong: true
};

function createBunkers() {
  state.bunkers = [];
  const blockSize = 4;
  const count = 4;
  const bunkerW = BUNKER_TEMPLATE[0].length * blockSize;
  const spacing = (canvas.width - count * bunkerW) / (count + 1);
  const baseY = 264;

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
            alive: true
          });
        }
      }
    }
  }
}

function createWave() {
  state.enemies = [];
  const rows = 4;
  const cols = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      state.enemies.push({
        x: 56 + c * 46,
        y: 30 + r * 28,
        w: 24,
        h: 18,
        alive: true,
        accent: r === 0
      });
    }
  }
  state.enemyDir = 1;
  state.lastStepTime = performance.now();
  state.lastEnemyShotTime = performance.now();
}

function updateHud() {
  els.hudScore.textContent = `${dict.score} ${String(state.score).padStart(4, '0')}`;
  els.hudLives.textContent = `${dict.lives} ${state.lives}`;
  els.hudHi.textContent = `${dict.hi} ${String(state.hi).padStart(4, '0')}`;
}

function startGame() {
  state.running = true;
  state.gameOver = false;
  state.score = 0;
  state.lives = 3;
  state.playerBullet = null;
  state.enemyBullets = [];
  state.player.x = Math.round((canvas.width - state.player.w) / 2);
  state.player.invulnUntil = 0;
  createBunkers();
  createWave();
  updateHud();
  els.overlay.classList.add('is-hidden');
}

function triggerGameOver() {
  state.running = false;
  state.gameOver = true;
  if (state.score > state.hi) {
    state.hi = state.score;
    localStorage.setItem(STORAGE_HI_KEY, String(state.hi));
  }
  updateHud();
  playTone(180, 0.28, 'sawtooth', 60);
  els.overlayTitle.textContent = dict.game_over;
  els.overlaySub.textContent = `${dict.score}: ${state.score}`;
  els.btnStart.textContent = dict.restart;
  els.overlay.classList.remove('is-hidden');
}

function shoot() {
  if (!state.running || state.playerBullet) return;
  state.playerBullet = {
    x: state.player.x + Math.floor(state.player.w / 2) - 2,
    y: state.player.y - 8,
    w: 4,
    h: 10,
    speed: 4.8
  };
  playTone(720, 0.06, 'square', 320);
}

function getStepInterval() {
  const aliveCount = state.enemies.filter((e) => e.alive).length;
  const total = state.enemies.length || 32;
  const ratio = aliveCount / total;
  return 130 + ratio * 520;
}

function spawnEnemyBullet(now) {
  if (now - state.lastEnemyShotTime < 1100) return;
  state.lastEnemyShotTime = now;

  // Pick bottom-most alive enemy per column
  const bottomByCol = new Map();
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const colKey = Math.round(enemy.x / 40);
    const existing = bottomByCol.get(colKey);
    if (!existing || enemy.y > existing.y) {
      bottomByCol.set(colKey, enemy);
    }
  }

  const shooters = Array.from(bottomByCol.values());
  if (shooters.length === 0) return;
  const shooter = shooters[Math.floor(Math.random() * shooters.length)];

  state.enemyBullets.push({
    x: shooter.x + Math.floor(shooter.w / 2) - 1,
    y: shooter.y + shooter.h + 2,
    w: 3,
    h: 9,
    speed: 2.6
  });
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function update(now) {
  if (!state.running) return;

  if (state.keys.left) state.player.x -= state.player.speed;
  if (state.keys.right) state.player.x += state.player.speed;
  state.player.x = Math.max(12, Math.min(canvas.width - state.player.w - 12, state.player.x));

  // Player bullet
  if (state.playerBullet) {
    state.playerBullet.y -= state.playerBullet.speed;
    if (state.playerBullet.y < -12) {
      state.playerBullet = null;
    } else {
      // Check bunker hit
      for (const block of state.bunkers) {
        if (block.alive && rectsOverlap(state.playerBullet, block)) {
          block.alive = false;
          state.playerBullet = null;
          break;
        }
      }
    }
  }

  // Player bullet vs enemies
  if (state.playerBullet) {
    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      if (rectsOverlap(state.playerBullet, enemy)) {
        enemy.alive = false;
        state.playerBullet = null;
        state.score += enemy.accent ? 20 : 10;
        if (state.score > state.hi) {
          state.hi = state.score;
          localStorage.setItem(STORAGE_HI_KEY, String(state.hi));
        }
        updateHud();
        playTone(440, 0.05, 'square', 160);
        break;
      }
    }
  }

  // Discrete enemy steps
  if (now - state.lastStepTime >= getStepInterval()) {
    state.lastStepTime = now;
    let hitEdge = false;
    const stepX = 10;

    for (const enemy of state.enemies) {
      if (!enemy.alive) continue;
      const nextX = enemy.x + state.enemyDir * stepX;
      if (nextX <= 12 || nextX + enemy.w >= canvas.width - 12) {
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
        // Erode bunkers if enemies reach them
        for (const block of state.bunkers) {
          if (block.alive && rectsOverlap(enemy, block)) {
            block.alive = false;
          }
        }
      }
    } else {
      for (const enemy of state.enemies) {
        if (!enemy.alive) continue;
        enemy.x += state.enemyDir * stepX;
      }
    }
  }

  // Enemy shooting
  spawnEnemyBullet(now);

  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const bullet = state.enemyBullets[i];
    bullet.y += bullet.speed;

    if (bullet.y > canvas.height) {
      state.enemyBullets.splice(i, 1);
      continue;
    }

    // Hit bunker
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

    // Hit player
    if (now >= state.player.invulnUntil && rectsOverlap(bullet, state.player)) {
      state.enemyBullets.splice(i, 1);
      state.lives -= 1;
      updateHud();
      playTone(140, 0.16, 'sawtooth', 70);
      if (state.lives <= 0) {
        triggerGameOver();
        return;
      }
      state.player.x = Math.round((canvas.width - state.player.w) / 2);
      state.player.invulnUntil = now + 1200;
    }
  }

  // Next wave
  if (state.enemies.every((e) => !e.alive)) {
    state.enemyBullets = [];
    state.playerBullet = null;
    createWave();
  }
}

function draw(now) {
  ctx.fillStyle = '#141413';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Bunkers
  ctx.fillStyle = '#b491d2';
  for (const block of state.bunkers) {
    if (block.alive) {
      ctx.fillRect(block.x, block.y, block.w, block.h);
    }
  }

  // Player ship (blink when invulnerable)
  const isBlinking = now < state.player.invulnUntil && Math.floor(now / 100) % 2 === 0;
  if (!isBlinking) {
    const px = 2;
    for (let r = 0; r < SHIP_SPRITE.length; r++) {
      for (let c = 0; c < SHIP_SPRITE[r].length; c++) {
        const cell = SHIP_SPRITE[r][c];
        if (!cell) continue;
        ctx.fillStyle = cell === 2 ? '#b491d2' : '#f2f0ec';
        ctx.fillRect(state.player.x + c * px, state.player.y + r * px, px, px);
      }
    }
  }

  // Player bullet
  if (state.playerBullet) {
    ctx.fillStyle = '#b491d2';
    ctx.fillRect(state.playerBullet.x, state.playerBullet.y, state.playerBullet.w, state.playerBullet.h);
  }

  // Enemy bullets (zigzag style)
  ctx.fillStyle = '#f2f0ec';
  for (const bullet of state.enemyBullets) {
    const offset = Math.floor(bullet.y / 6) % 2 === 0 ? -1 : 1;
    ctx.fillRect(bullet.x + offset, bullet.y, bullet.w, 5);
    ctx.fillRect(bullet.x - offset, bullet.y + 4, bullet.w, 5);
  }

  // Enemies
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    ctx.fillStyle = enemy.accent ? '#b491d2' : '#f2f0ec';
    const px = 3;
    for (let r = 0; r < BUG_SPRITE.length; r++) {
      for (let c = 0; c < BUG_SPRITE[r].length; c++) {
        if (BUG_SPRITE[r][c]) {
          ctx.fillRect(enemy.x + c * px, enemy.y + r * px, px, px);
        }
      }
    }
  }
}

function loop(now) {
  update(now);
  draw(now);
  requestAnimationFrame(loop);
}

// Controls
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = true;
  if (e.key === ' ') {
    e.preventDefault();
    if (!state.running) startGame();
    else shoot();
  }
});

document.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
});

els.btnStart.addEventListener('click', startGame);
els.btnReset.addEventListener('click', startGame);

els.btnVol.addEventListener('click', () => {
  sfxEnabled = !sfxEnabled;
  els.btnVol.setAttribute('aria-pressed', String(sfxEnabled));
  els.btnVol.textContent = sfxEnabled ? dict.vol_on : dict.vol_off;
});

els.btnScan.addEventListener('click', () => {
  state.crtStrong = !state.crtStrong;
  els.btnScan.setAttribute('aria-pressed', String(state.crtStrong));
  els.btnScan.textContent = state.crtStrong ? dict.crt_on : dict.crt_low;
  els.scanlines.classList.toggle('is-subtle', !state.crtStrong);
});

els.btnPower.addEventListener('click', () => {
  state.running = false;
  els.led.classList.remove('is-on');
  els.screenWrap.classList.add('is-powering-off');
  setTimeout(() => {
    window.location.href = '../';
  }, 500);
});

// Touch controls
const bindTouch = (el, key) => {
  el.addEventListener('touchstart', (e) => { e.preventDefault(); state.keys[key] = true; }, { passive: false });
  el.addEventListener('touchend', (e) => { e.preventDefault(); state.keys[key] = false; }, { passive: false });
};
bindTouch(els.touchLeft, 'left');
bindTouch(els.touchRight, 'right');
els.touchFire.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (!state.running) startGame();
  else shoot();
}, { passive: false });

// Init
els.overlaySub.textContent = dict.prompt_start;
els.btnStart.textContent = dict.start;
els.btnVol.textContent = dict.vol_off;
els.btnScan.textContent = dict.crt_on;
updateHud();
requestAnimationFrame(loop);
