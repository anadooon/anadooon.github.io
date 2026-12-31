/**
 * Main application controller: state management, URL/localStorage sync,
 * and efficient DOM rendering.
 */

import {
  TYPES,
  TYPE_MAP,
  DEFENSIVE_ABILITIES,
  calculateTeamDefense,
} from "./types.js";
import {
  fetchPokemon,
  getRandomDexId,
  getPokemonIndex,
  formatDexNumber,
  PokeApiError,
} from "./api.js";

const MAX_TEAM_SIZE = 6;
const STORAGE_KEY = "pokecheck_team_v1";

const state = {
  /** @type {Array<object|null>} */
  team: Array(MAX_TEAM_SIZE).fill(null),
  /** @type {Set<number>} */
  loadingSlots: new Set(),
  isAdding: false,
  selectedSlot: 0,
  pokemonIndex: [],
  filteredResults: [],
  activeIndex: -1,
};

let indexLoadPromise = null;

const els = {
  searchForm: document.getElementById("search-form"),
  pokemonInput: document.getElementById("pokemon-input"),
  autocompleteList: document.getElementById("autocomplete-list"),
  addBtn: document.getElementById("add-btn"),
  addSpinner: document.getElementById("add-spinner"),
  randomBtn: document.getElementById("random-btn"),
  copyLinkBtn: document.getElementById("copy-link-btn"),
  clearBtn: document.getElementById("clear-btn"),
  feedback: document.getElementById("search-feedback"),
  teamCount: document.getElementById("team-count"),
  teamGrid: document.getElementById("team-grid"),
  typeGrid: document.getElementById("type-grid"),
  globalShinyBtn: document.getElementById("global-shiny-btn"),
  backspaceBtn: document.getElementById("backspace-btn"),
  clearInputBtn: document.getElementById("clear-input-btn"),
  blueKeypad: document.querySelector(".blue-keypad"),
  dpad: document.querySelector(".dpad"),
};

function setFeedback(message = "", isError = false) {
  els.feedback.textContent = message;
  els.feedback.classList.toggle("error", Boolean(message && isError));
}

function setAddLoading(loading) {
  state.isAdding = loading;
  els.addBtn.disabled = loading;
  els.randomBtn.disabled = loading;
  els.addSpinner.classList.toggle("hidden", !loading);
}

function getActiveMembers() {
  return state.team.filter(Boolean);
}

function getSafeSpriteUrl(url) {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

function createTypeBadge(typeInfo) {
  const badge = document.createElement("span");
  badge.className = "type-badge";
  badge.style.backgroundColor =
    typeof typeInfo.color === "string" &&
    /^#[0-9a-fA-F]{3,8}$/.test(typeInfo.color)
      ? typeInfo.color
      : "#607d8b";
  badge.textContent = typeInfo.name;
  return badge;
}

function syncPersistence() {
  const slugs = getActiveMembers().map((m) => m.slug);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // Ignore storage quota errors
  }

  const url = new URL(window.location.href);
  if (slugs.length > 0) {
    url.searchParams.set("team", slugs.join(","));
  } else {
    url.searchParams.delete("team");
  }
  window.history.replaceState(null, "", url.toString());
}

function createMemberFromPokemon(pokemon) {
  return {
    ...pokemon,
    shiny: false,
    considerAbility: false,
  };
}

function formatMultiplier(mult) {
  if (mult === 0) return { text: "INM", cls: "mult-0" };
  if (mult === 4) return { text: "x4", cls: "mult-4" };
  if (mult === 2) return { text: "x2", cls: "mult-2" };
  if (mult === 0.5) return { text: "x0.5", cls: "mult-05" };
  if (mult === 0.25) return { text: "x0.25", cls: "mult-025" };
  return { text: "x1", cls: "mult-1" };
}

function renderTeam() {
  const activeCount = getActiveMembers().length;
  els.teamCount.textContent = `${activeCount} / ${MAX_TEAM_SIZE}`;

  const fragment = document.createDocumentFragment();

  for (let i = 0; i < MAX_TEAM_SIZE; i += 1) {
    const slot = document.createElement("article");
    const member = state.team[i];

    if (state.loadingSlots.has(i)) {
      slot.className = "team-slot loading";
      slot.setAttribute("aria-label", `Cargando espacio ${i + 1}`);
      const spinner = document.createElement("span");
      spinner.className = "pokeball-spinner";
      spinner.setAttribute("aria-hidden", "true");
      slot.appendChild(spinner);
      fragment.appendChild(slot);
      continue;
    }

    if (!member) {
      slot.className = `team-slot empty${state.selectedSlot === i ? " selected" : ""}`;
      const emptyContent = document.createElement("div");
      emptyContent.className = "slot-empty-content";

      const ball = document.createElement("span");
      ball.className = "pokeball-icon";
      ball.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.textContent = `Espacio ${i + 1}`;

      emptyContent.append(ball, label);
      slot.appendChild(emptyContent);
      fragment.appendChild(slot);
      continue;
    }

    slot.className = `team-slot filled${state.selectedSlot === i ? " selected" : ""}`;

    const cardTop = document.createElement("div");
    cardTop.className = "card-top";

    const spriteWrap = document.createElement("div");
    spriteWrap.className = "sprite-wrap";

    const rawSpriteUrl =
      member.shiny && member.sprites.shiny
        ? member.sprites.shiny
        : member.sprites.default;
    const safeSpriteUrl = getSafeSpriteUrl(rawSpriteUrl);

    if (safeSpriteUrl) {
      const spriteImg = document.createElement("img");
      spriteImg.className = "pokemon-sprite";
      spriteImg.src = safeSpriteUrl;
      spriteImg.alt = member.name;
      spriteImg.loading = "lazy";
      spriteWrap.appendChild(spriteImg);
    } else {
      const ball = document.createElement("span");
      ball.className = "pokeball-icon";
      ball.setAttribute("aria-hidden", "true");
      spriteWrap.appendChild(ball);
    }

    const cardInfo = document.createElement("div");
    cardInfo.className = "card-info";

    const cardHeaderRow = document.createElement("div");
    cardHeaderRow.className = "card-header-row";

    const dexNum = document.createElement("span");
    dexNum.className = "dex-num";
    dexNum.textContent = member.dexNumber;

    const cardActions = document.createElement("div");
    cardActions.className = "card-actions";

    const shinyBtn = document.createElement("button");
    shinyBtn.type = "button";
    shinyBtn.className = `icon-btn${member.shiny ? " shiny-active" : ""}`;
    shinyBtn.dataset.action = "toggle-shiny";
    shinyBtn.dataset.index = String(i);
    shinyBtn.title = "Alternar sprite variocolor (Shiny)";
    shinyBtn.setAttribute(
      "aria-label",
      `Alternar sprite shiny de ${member.name}`,
    );
    shinyBtn.textContent = "★";

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "icon-btn remove-btn";
    removeBtn.dataset.action = "remove";
    removeBtn.dataset.index = String(i);
    removeBtn.title = "Quitar del equipo";
    removeBtn.setAttribute("aria-label", `Quitar a ${member.name} del equipo`);
    removeBtn.textContent = "✕";

    cardActions.append(shinyBtn, removeBtn);
    cardHeaderRow.append(dexNum, cardActions);

    const nameEl = document.createElement("h3");
    nameEl.className = "pokemon-name";
    nameEl.title = member.name;
    nameEl.textContent = member.name;

    const hpBar = document.createElement("div");
    hpBar.className = "hp-bar";
    hpBar.setAttribute("aria-hidden", "true");
    const hpFill = document.createElement("div");
    hpFill.className = "hp-bar-fill";
    hpBar.appendChild(hpFill);

    const typeBadges = document.createElement("div");
    typeBadges.className = "type-badges";
    member.types.forEach((typeId) => {
      const typeInfo = Object.hasOwn(TYPE_MAP, typeId)
        ? TYPE_MAP[typeId]
        : { name: typeId, color: "#607d8b" };
      typeBadges.appendChild(createTypeBadge(typeInfo));
    });

    cardInfo.append(cardHeaderRow, nameEl, hpBar, typeBadges);
    cardTop.append(spriteWrap, cardInfo);
    slot.appendChild(cardTop);

    const abilityInfo =
      member.defensiveAbility &&
      Object.hasOwn(DEFENSIVE_ABILITIES, member.defensiveAbility)
        ? DEFENSIVE_ABILITIES[member.defensiveAbility]
        : null;

    if (abilityInfo) {
      const abilityRow = document.createElement("div");
      abilityRow.className = "ability-row";

      const abilityText = document.createElement("span");
      abilityText.textContent = `${abilityInfo.nameEs}: ${abilityInfo.note}`;

      const abilityToggle = document.createElement("label");
      abilityToggle.className = "ability-toggle";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.dataset.action = "toggle-ability";
      checkbox.dataset.index = String(i);
      checkbox.checked = Boolean(member.considerAbility);

      const toggleLabel = document.createElement("span");
      toggleLabel.textContent = "Activar";

      abilityToggle.append(checkbox, toggleLabel);
      abilityRow.append(abilityText, abilityToggle);
      slot.appendChild(abilityRow);
    }

    fragment.appendChild(slot);
  }

  els.teamGrid.replaceChildren(fragment);
}

function renderAnalysis() {
  const activeMembers = getActiveMembers();
  const { byType } = calculateTeamDefense(activeMembers);
  const fragment = document.createDocumentFragment();

  for (const type of TYPES) {
    const stats = byType[type.id];
    const isEmpty =
      stats.weak === 0 && stats.resist === 0 && stats.immune === 0;
    const card = document.createElement("div");
    card.className = `type-card${stats.isCritical ? " critical" : ""}${isEmpty ? " is-empty" : ""}`;

    const top = document.createElement("div");
    top.className = "type-card-top";
    top.appendChild(createTypeBadge(type));

    const counts = document.createElement("div");
    counts.className = "type-counts";

    const countWeak = document.createElement("span");
    countWeak.className = "count-weak";
    countWeak.title = "Débil (x2 / x4)";
    countWeak.textContent = `DÉB ${stats.weak}`;

    const countResist = document.createElement("span");
    countResist.className = "count-resist";
    countResist.title = "Resistente (x0.5 / x0.25)";
    countResist.textContent = `RES ${stats.resist}`;

    const countImmune = document.createElement("span");
    countImmune.className = "count-immune";
    countImmune.title = "Inmune (x0)";
    countImmune.textContent = `INM ${stats.immune}`;

    counts.append(countWeak, countResist, countImmune);
    card.append(top, counts);

    if (activeMembers.length > 0) {
      const multsWrap = document.createElement("div");
      multsWrap.className = "member-mults";

      activeMembers.forEach((member, idx) => {
        const mult = stats.memberMultipliers[idx];
        const { text, cls } = formatMultiplier(mult);
        const pill = document.createElement("span");
        pill.className = `mult-pill ${cls}`;
        pill.title = `${member.name}: ${text}`;
        pill.textContent = text;
        multsWrap.appendChild(pill);
      });

      card.appendChild(multsWrap);
    }

    fragment.appendChild(card);
  }

  els.typeGrid.replaceChildren(fragment);
}

function renderAll() {
  renderTeam();
  renderAnalysis();
}

async function addPokemonToTeam(query) {
  const emptyIndex = state.team.findIndex((m) => m === null);
  if (emptyIndex === -1) {
    setFeedback(
      "El equipo ya tiene 6 Pokémon. Quita uno para añadir otro.",
      true,
    );
    return;
  }

  setFeedback("");
  setAddLoading(true);
  state.loadingSlots.add(emptyIndex);
  renderTeam();

  try {
    const pokemon = await fetchPokemon(query);
    state.team[emptyIndex] = createMemberFromPokemon(pokemon);
    syncPersistence();
    els.pokemonInput.value = "";
  } catch (err) {
    const msg =
      err instanceof PokeApiError
        ? err.message
        : "Ocurrió un error inesperado al buscar el Pokémon.";
    setFeedback(msg, true);
  } finally {
    state.loadingSlots.delete(emptyIndex);
    setAddLoading(false);
    renderAll();
  }
}

async function loadInitialTeam() {
  const params = new URLSearchParams(window.location.search);
  const urlTeam = params.get("team");

  let queries = [];
  if (urlTeam) {
    queries = urlTeam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_TEAM_SIZE);
  } else {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          queries = parsed.slice(0, MAX_TEAM_SIZE);
        }
      }
    } catch {
      queries = [];
    }
  }

  if (queries.length === 0) {
    renderAll();
    return;
  }

  queries.forEach((_, idx) => state.loadingSlots.add(idx));
  renderAll();

  const results = await Promise.allSettled(queries.map((q) => fetchPokemon(q)));
  let failedCount = 0;
  let slotIdx = 0;

  results.forEach((res, idx) => {
    state.loadingSlots.delete(idx);
    if (res.status === "fulfilled") {
      state.team[slotIdx] = createMemberFromPokemon(res.value);
      slotIdx += 1;
    } else {
      failedCount += 1;
    }
  });

  if (failedCount > 0) {
    setFeedback(
      `No se pudieron cargar ${failedCount} Pokémon de la lista inicial.`,
      true,
    );
  }

  syncPersistence();
  renderAll();
}

function handleTeamGridClick(event) {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;

  const index = Number.parseInt(btn.dataset.index, 10);
  const member = state.team[index];
  if (!member) return;

  if (btn.dataset.action === "remove") {
    state.team[index] = null;
    syncPersistence();
    setFeedback("");
    renderAll();
  } else if (btn.dataset.action === "toggle-shiny") {
    member.shiny = !member.shiny;
    renderTeam();
  }
}

function handleTeamGridChange(event) {
  const checkbox = event.target.closest('input[data-action="toggle-ability"]');
  if (!checkbox) return;

  const index = Number.parseInt(checkbox.dataset.index, 10);
  const member = state.team[index];
  if (!member) return;

  member.considerAbility = checkbox.checked;
  renderAnalysis();
}

async function handleCopyLink() {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    const originalText = els.copyLinkBtn.textContent;
    els.copyLinkBtn.textContent = "¡Enlace copiado!";
    setTimeout(() => {
      els.copyLinkBtn.textContent = originalText;
    }, 1800);
  } catch {
    setFeedback("No se pudo copiar el enlace al portapapeles.", true);
  }
}

function handleClearTeam() {
  state.team = Array(MAX_TEAM_SIZE).fill(null);
  state.loadingSlots.clear();
  syncPersistence();
  setFeedback("");
  renderAll();
}

function formatDisplayName(slug) {
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function closeAutocomplete() {
  state.filteredResults = [];
  state.activeIndex = -1;
  els.autocompleteList.classList.add("hidden");
  els.autocompleteList.replaceChildren();
  els.pokemonInput.setAttribute("aria-expanded", "false");
}

function renderAutocomplete() {
  if (state.filteredResults.length === 0) {
    closeAutocomplete();
    return;
  }

  const fragment = document.createDocumentFragment();
  state.filteredResults.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = `autocomplete-item${idx === state.activeIndex ? " active" : ""}`;
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", String(idx === state.activeIndex));
    li.dataset.index = String(idx);

    const dexSpan = document.createElement("span");
    dexSpan.className = "autocomplete-dex";
    dexSpan.textContent = formatDexNumber(item.id);

    const nameSpan = document.createElement("span");
    nameSpan.textContent = formatDisplayName(item.name);

    li.append(dexSpan, nameSpan);
    fragment.appendChild(li);
  });

  els.autocompleteList.replaceChildren(fragment);
  els.autocompleteList.classList.remove("hidden");
  els.pokemonInput.setAttribute("aria-expanded", "true");
}

function ensurePokemonIndexLoaded() {
  if (state.pokemonIndex.length > 0 || indexLoadPromise) {
    return indexLoadPromise;
  }

  indexLoadPromise = getPokemonIndex()
    .then((index) => {
      state.pokemonIndex = Array.isArray(index) ? index : [];
      if (state.pokemonIndex.length === 0) {
        indexLoadPromise = null;
      } else if (
        document.activeElement === els.pokemonInput &&
        els.pokemonInput.value.trim()
      ) {
        updateAutocomplete(els.pokemonInput.value);
      }
      return state.pokemonIndex;
    })
    .catch(() => {
      indexLoadPromise = null;
      return [];
    });

  return indexLoadPromise;
}

function updateAutocomplete(rawQuery) {
  const query = String(rawQuery ?? "")
    .trim()
    .toLowerCase();
  if (!query || state.pokemonIndex.length === 0) {
    closeAutocomplete();
    return;
  }

  let matches = [];
  if (/^\d+$/.test(query)) {
    const stripped = String(Number.parseInt(query, 10));
    const exact = [];
    const prefix = [];
    for (const item of state.pokemonIndex) {
      const idStr = String(item.id);
      const padded = idStr.padStart(4, "0");
      if (idStr === stripped || padded === query) {
        exact.push(item);
      } else if (idStr.startsWith(stripped) || padded.startsWith(query)) {
        prefix.push(item);
      }
      if (exact.length + prefix.length >= 8 && exact.length > 0) break;
    }
    matches = [...exact, ...prefix].slice(0, 8);
  } else {
    const starts = [];
    const contains = [];
    for (const item of state.pokemonIndex) {
      if (item.name.startsWith(query)) {
        starts.push(item);
      } else if (item.name.includes(query)) {
        contains.push(item);
      }
    }
    matches = [...starts, ...contains].slice(0, 8);
  }

  state.filteredResults = matches;
  state.activeIndex = -1;
  renderAutocomplete();
}

function selectAutocompleteItem(index) {
  const item = state.filteredResults[index];
  if (!item) return;
  closeAutocomplete();
  els.pokemonInput.value = "";
  addPokemonToTeam(item.id);
}

els.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (state.activeIndex >= 0 && state.filteredResults[state.activeIndex]) {
    selectAutocompleteItem(state.activeIndex);
    return;
  }
  closeAutocomplete();
  addPokemonToTeam(els.pokemonInput.value);
});

els.pokemonInput.addEventListener("focus", () => {
  ensurePokemonIndexLoaded();
});

els.pokemonInput.addEventListener("input", (event) => {
  ensurePokemonIndexLoaded();
  updateAutocomplete(event.target.value);
});

els.pokemonInput.addEventListener("keydown", (event) => {
  if (state.filteredResults.length === 0) return;

  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.activeIndex = (state.activeIndex + 1) % state.filteredResults.length;
    renderAutocomplete();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.activeIndex =
      (state.activeIndex - 1 + state.filteredResults.length) %
      state.filteredResults.length;
    renderAutocomplete();
  } else if (event.key === "Escape") {
    closeAutocomplete();
  }
});

els.autocompleteList.addEventListener("mousedown", (event) => {
  const item = event.target.closest("li[data-index]");
  if (!item) return;
  event.preventDefault();
  selectAutocompleteItem(Number.parseInt(item.dataset.index, 10));
});

document.addEventListener("click", (event) => {
  if (!els.searchForm.contains(event.target)) {
    closeAutocomplete();
  }
});

els.randomBtn.addEventListener("click", () => {
  addPokemonToTeam(getRandomDexId());
});

els.copyLinkBtn.addEventListener("click", handleCopyLink);
els.clearBtn.addEventListener("click", handleClearTeam);
els.teamGrid.addEventListener("click", handleTeamGridClick);
els.teamGrid.addEventListener("change", handleTeamGridChange);

els.blueKeypad?.addEventListener("click", (event) => {
  const key = event.target.closest("button[data-digit]");
  if (!key) return;
  els.pokemonInput.value += key.dataset.digit;
  els.pokemonInput.focus();
});

els.backspaceBtn?.addEventListener("click", () => {
  els.pokemonInput.value = els.pokemonInput.value.slice(0, -1);
  els.pokemonInput.focus();
});

els.clearInputBtn?.addEventListener("click", () => {
  els.pokemonInput.value = "";
  els.pokemonInput.focus();
});

els.globalShinyBtn?.addEventListener("click", () => {
  const active = getActiveMembers();
  if (active.length === 0) return;
  const anyNotShiny = active.some((m) => !m.shiny);
  active.forEach((m) => {
    m.shiny = anyNotShiny;
  });
  setFeedback(anyNotShiny ? "MODO SHINY: ON" : "MODO SHINY: OFF");
  renderTeam();
});

els.dpad?.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-dpad]");
  if (!btn) return;
  const dir = btn.dataset.dpad;
  if (dir === "left")
    state.selectedSlot = (state.selectedSlot + 5) % MAX_TEAM_SIZE;
  if (dir === "right")
    state.selectedSlot = (state.selectedSlot + 1) % MAX_TEAM_SIZE;
  if (dir === "up")
    state.selectedSlot = (state.selectedSlot + 4) % MAX_TEAM_SIZE;
  if (dir === "down")
    state.selectedSlot = (state.selectedSlot + 2) % MAX_TEAM_SIZE;
  renderTeam();
});

loadInitialTeam();
