# `plan.md` — `anadooon // LAB`

Especificación de arquitectura y hoja de ruta de implementación por fases para el hub de proyectos en **GitHub Pages** (`anadooon.github.io/proyectos/`).

---

## 0. Contexto y restricciones globales (No negociables)

- **Stack:** HTML5, CSS3 y JavaScript ES Modules puro. Cero frameworks, cero bundlers, cero librerías externas.
- **Alojamiento:** GitHub Pages (100% estático, rutas relativas estrictas para funcionar en subcarpeta).
- **Audio:** Web Audio API sintetizado en tiempo real. Cero archivos `.mp3` / `.wav`.
- **Sistema de diseño (Anti-AI-slop):**
  - **Tema único:** Modo oscuro mate.
  - **Paleta semántica:**
    - `--bg: #141413`
    - `--surface: #1c1c1a`
    - `--surface-elevated: #232320`
    - `--border: #2a2a27`
    - `--border-strong: #3d3d38`
    - `--text-primary: #f2f0ec`
    - `--text-muted: #9e9a93` (WCAG AA)
    - `--accent: #b491d2` (violeta claro tipo Ditto, sólido, sin resplandores)
  - **Tipografía:** `Space Grotesk` (títulos y navegación, tracking negativo en display) + `IBM Plex Mono` (metadatos, contadores, etiquetas y botones). _Sentence case_.
  - **Prohibiciones:** Cero `backdrop-blur`/glassmorphism, cero `blur-3xl`, cero texto con degradado, cero cuadrículas/mallas de fondo, cero emojis, cero bordes redondeados grandes (máximo `2px`–`4px`), cero tarjetas anidadas ("muñeca rusa"), cero `fade-in-up` genéricos.
  - **Idioma:** Bilingüe `ES / EN` con selector en barra superior y persistencia en `localStorage` (`lab_lang`).
  - **Aislamiento de datos:** Todo el `localStorage` del hub usa prefijo `lab_`. Prohibido tocar `pokecheck/` salvo para añadir el enlace de retorno (`../`) si se pide explícitamente.

---

## 1. Arquitectura de archivos

```text
proyectos/
├── plan.md               # Este documento
├── index.html            # Hub principal (barra superior, Cover Flow, ficha)
├── projects.json         # Fuente única de verdad para los discos reales
├── css/
│   ├── main.css          # Tokens, reset, topbar, inspector y footer
│   └── coverflow.css     # Escenario 3D, jewel cases, reflejo y animación de apertura
├── js/
│   ├── app.js            # Estado, carga de projects.json, i18n, navegación
│   └── sfx.js            # Síntesis Web Audio API (clic acrílico, apertura, glitch)
├── assets/
│   └── covers/           # Carátulas cuadradas 1:1 (ej. pokecheck.png)
├── minijuego/
│   ├── index.html        # Página independiente del monitor CRT
│   ├── crt.css           # Marco físico, scanlines, curvatura y animación de apagado
│   └── game.js           # Motor de Bit Invaders (Canvas 2D + audio 8-bit)
└── pokecheck/            # Proyecto existente (intacto)
```
