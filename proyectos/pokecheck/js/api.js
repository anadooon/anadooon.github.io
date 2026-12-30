/**
 * Pure ES module for PokéAPI communication with in-memory caching,
 * Spanish species name resolution, and typed error handling. No DOM access.
 */

import { DEFENSIVE_ABILITIES } from './types.js';

const BASE_URL = 'https://pokeapi.co/api/v2';
const MAX_NATIONAL_DEX = 1025;
const INDEX_STORAGE_KEY = 'pokecheck_index_v1';

let pokemonIndexCache = null;

export class PokeApiError extends Error {
  /**
   * @param {string} message
   * @param {'NOT_FOUND'|'NETWORK'|'INVALID_INPUT'|'UNKNOWN'} code
   */
  constructor(message, code = 'UNKNOWN') {
    super(message);
    this.name = 'PokeApiError';
    this.code = code;
  }
}

const pokemonCache = new Map();
const speciesCache = new Map();

/**
 * Normalizes a user query (e.g., "094" -> "94", "  Gengar " -> "gengar").
 * @param {string|number} query
 * @returns {string}
 */
export function normalizeQuery(query) {
  const raw = String(query ?? '').trim().toLowerCase();
  if (!raw) {
    throw new PokeApiError('Introduce un nombre o número de Pokédex.', 'INVALID_INPUT');
  }
  if (/^\d+$/.test(raw)) {
    return String(Number.parseInt(raw, 10));
  }
  return raw;
}

/**
 * Formats a National Pokédex ID as "Nº 0094".
 * @param {number} id
 * @returns {string}
 */
export function formatDexNumber(id) {
  return `Nº ${String(id).padStart(4, '0')}`;
}

async function fetchJson(url, notFoundMessage) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new PokeApiError('Error de conexión con PokéAPI. Comprueba tu red.', 'NETWORK');
  }

  if (response.status === 404) {
    throw new PokeApiError(notFoundMessage, 'NOT_FOUND');
  }
  if (!response.ok) {
    throw new PokeApiError(`Error del servidor (${response.status}).`, 'NETWORK');
  }

  return response.json();
}

/**
 * Fetches Spanish official name from pokemon-species endpoint.
 * Falls back to capitalized English name if unavailable.
 * @param {string} speciesUrl
 * @param {string} fallbackName
 * @returns {Promise<string>}
 */
async function fetchSpanishName(speciesUrl, fallbackName) {
  if (!speciesUrl) return fallbackName;
  if (speciesCache.has(speciesUrl)) {
    return speciesCache.get(speciesUrl);
  }

  try {
    const speciesData = await fetchJson(speciesUrl, 'Especie no encontrada.');
    const esEntry = Array.isArray(speciesData.names)
      ? speciesData.names.find((n) => n.language?.name === 'es')
      : null;
    const resolved = esEntry?.name || fallbackName;
    speciesCache.set(speciesUrl, resolved);
    return resolved;
  } catch {
    return fallbackName;
  }
}

/**
 * Fetches a Pokémon by English name or National Pokédex ID.
 * @param {string|number} query
 * @returns {Promise<{
 *   id: number,
 *   slug: string,
 *   name: string,
 *   dexNumber: string,
 *   types: string[],
 *   sprites: { default: string|null, shiny: string|null },
 *   abilities: string[],
 *   defensiveAbility: string|null
 * }>}
 */
export async function fetchPokemon(query) {
  const normalized = normalizeQuery(query);

  if (pokemonCache.has(normalized)) {
    return pokemonCache.get(normalized);
  }

  let data;
  try {
    data = await fetchJson(
      `${BASE_URL}/pokemon/${encodeURIComponent(normalized)}`,
      `No se encontró ningún Pokémon para "${query}".`
    );
  } catch (err) {
    if (err instanceof PokeApiError && err.code === 'NOT_FOUND' && !/^\d+$/.test(normalized)) {
      const speciesData = await fetchJson(
        `${BASE_URL}/pokemon-species/${encodeURIComponent(normalized)}`,
        `No se encontró ningún Pokémon para "${query}".`
      );
      const defaultVariety =
        speciesData.varieties?.find((v) => v.is_default)?.pokemon?.name ||
        speciesData.varieties?.[0]?.pokemon?.name;
      if (!defaultVariety) {
        throw err;
      }
      data = await fetchJson(
        `${BASE_URL}/pokemon/${encodeURIComponent(defaultVariety)}`,
        `No se encontró ningún Pokémon para "${query}".`
      );
    } else {
      throw err;
    }
  }

  const fallbackName = data.name
    ? data.name.charAt(0).toUpperCase() + data.name.slice(1)
    : String(data.id);

  const spanishName = await fetchSpanishName(data.species?.url, fallbackName);

  const abilities = Array.isArray(data.abilities)
    ? data.abilities.map((a) => a.ability?.name).filter(Boolean)
    : [];

  const defensiveAbility =
    abilities.find((ab) => Object.hasOwn(DEFENSIVE_ABILITIES, ab)) || null;

  const pokemon = {
    id: data.id,
    slug: data.name,
    name: spanishName,
    dexNumber: formatDexNumber(data.id),
    types: Array.isArray(data.types)
      ? data.types
          .slice()
          .sort((a, b) => a.slot - b.slot)
          .map((t) => t.type?.name)
          .filter(Boolean)
      : [],
    sprites: {
      default:
        data.sprites?.front_default ||
        data.sprites?.other?.['official-artwork']?.front_default ||
        null,
      shiny:
        data.sprites?.front_shiny ||
        data.sprites?.other?.['official-artwork']?.front_shiny ||
        null,
    },
    abilities,
    defensiveAbility,
  };

  pokemonCache.set(normalized, pokemon);
  pokemonCache.set(String(pokemon.id), pokemon);
  pokemonCache.set(pokemon.slug, pokemon);

  return pokemon;
}

/**
 * Returns a random National Pokédex ID between 1 and MAX_NATIONAL_DEX.
 * @returns {number}
 */
export function getRandomDexId() {
  return Math.floor(Math.random() * MAX_NATIONAL_DEX) + 1;
}

/**
 * Fetches and caches the full Pokémon index ({ id, name }) for autocomplete.
 * Uses memory + localStorage; returns [] on network failure.
 * @returns {Promise<Array<{id: number, name: string}>>}
 */
export async function getPokemonIndex() {
  if (pokemonIndexCache) {
    return pokemonIndexCache;
  }

  try {
    const stored = localStorage.getItem(INDEX_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        pokemonIndexCache = parsed;
        return pokemonIndexCache;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  try {
    const data = await fetchJson(
      `${BASE_URL}/pokemon?limit=${MAX_NATIONAL_DEX}&offset=0`,
      'No se pudo cargar el índice de Pokémon.'
    );
    const list = Array.isArray(data.results)
      ? data.results
          .map((item) => {
            const match = item.url?.match(/\/(\d+)\/?$/);
            const id = match ? Number.parseInt(match[1], 10) : null;
            return id && item.name ? { id, name: item.name } : null;
          })
          .filter(Boolean)
      : [];

    pokemonIndexCache = list;
    try {
      localStorage.setItem(INDEX_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
    return list;
  } catch {
    return [];
  }
}
