/**
 * Pure ES module for Pokémon type definitions, defensive effectiveness matrix,
 * and team defense calculations. No DOM access.
 */

export const TYPES = [
  { id: 'normal', name: 'Normal', color: '#A8A77A' },
  { id: 'fire', name: 'Fuego', color: '#EE8130' },
  { id: 'water', name: 'Agua', color: '#6390F0' },
  { id: 'electric', name: 'Eléctrico', color: '#F7D02C' },
  { id: 'grass', name: 'Planta', color: '#7AC74C' },
  { id: 'ice', name: 'Hielo', color: '#96D9D6' },
  { id: 'fighting', name: 'Lucha', color: '#C22E28' },
  { id: 'poison', name: 'Veneno', color: '#A33EA1' },
  { id: 'ground', name: 'Tierra', color: '#E2BF65' },
  { id: 'flying', name: 'Volador', color: '#A98FF3' },
  { id: 'psychic', name: 'Psíquico', color: '#F95587' },
  { id: 'bug', name: 'Bicho', color: '#A6B91A' },
  { id: 'rock', name: 'Roca', color: '#B6A136' },
  { id: 'ghost', name: 'Fantasma', color: '#735797' },
  { id: 'dragon', name: 'Dragón', color: '#6F35FC' },
  { id: 'dark', name: 'Siniestro', color: '#705746' },
  { id: 'steel', name: 'Acero', color: '#B7B7CE' },
  { id: 'fairy', name: 'Hada', color: '#D685AD' },
];

export const TYPE_MAP = Object.fromEntries(TYPES.map((t) => [t.id, t]));

/**
 * Attacking type -> defending type -> multiplier (only non-1x entries listed).
 * Matches modern main-series games (Gen VI+, including Fairy).
 */
const EFFECTIVENESS = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

/**
 * Defensive abilities that alter incoming type multipliers.
 */
export const DEFENSIVE_ABILITIES = {
  levitate: {
    nameEs: 'Levitación',
    note: 'Inmune a Tierra',
    modifiers: { ground: 0 },
  },
  'earth-eater': {
    nameEs: 'Geofagia',
    note: 'Inmune a Tierra',
    modifiers: { ground: 0 },
  },
  'flash-fire': {
    nameEs: 'Absorbe Fuego',
    note: 'Inmune a Fuego',
    modifiers: { fire: 0 },
  },
  'well-baked-body': {
    nameEs: 'Cuerpo Horneado',
    note: 'Inmune a Fuego',
    modifiers: { fire: 0 },
  },
  'water-absorb': {
    nameEs: 'Absorbe Agua',
    note: 'Inmune a Agua',
    modifiers: { water: 0 },
  },
  'dry-skin': {
    nameEs: 'Piel Seca',
    note: 'Inmune a Agua (Fuego x1.25)',
    modifiers: { water: 0 },
  },
  'storm-drain': {
    nameEs: 'Colector',
    note: 'Inmune a Agua',
    modifiers: { water: 0 },
  },
  'volt-absorb': {
    nameEs: 'Absorbe Elec.',
    note: 'Inmune a Eléctrico',
    modifiers: { electric: 0 },
  },
  'lightning-rod': {
    nameEs: 'Pararrayos',
    note: 'Inmune a Eléctrico',
    modifiers: { electric: 0 },
  },
  'motor-drive': {
    nameEs: 'Electromotor',
    note: 'Inmune a Eléctrico',
    modifiers: { electric: 0 },
  },
  'sap-sipper': {
    nameEs: 'Herbívoro',
    note: 'Inmune a Planta',
    modifiers: { grass: 0 },
  },
  'thick-fat': {
    nameEs: 'Sebo',
    note: 'Resiste Fuego y Hielo (x0.5)',
    multipliers: { fire: 0.5, ice: 0.5 },
  },
};

/**
 * Calculates the defensive multiplier of a single Pokémon against an attacking type.
 * @param {string[]} defenderTypes - Array of 1 or 2 type IDs.
 * @param {string} attackType - Attacking type ID.
 * @param {string|null} [activeAbility] - Optional defensive ability ID if enabled.
 * @returns {number} 0, 0.25, 0.5, 1, 2, or 4.
 */
export function getTypeMultiplier(defenderTypes, attackType, activeAbility = null) {
  const chart = EFFECTIVENESS[attackType];
  if (!chart) return 1;

  let multiplier = 1;
  for (const defType of defenderTypes) {
    const factor = chart[defType] ?? 1;
    multiplier *= factor;
  }

  if (activeAbility && DEFENSIVE_ABILITIES[activeAbility]) {
    const ability = DEFENSIVE_ABILITIES[activeAbility];
    if (ability.modifiers && Object.hasOwn(ability.modifiers, attackType)) {
      multiplier = ability.modifiers[attackType];
    } else if (ability.multipliers && Object.hasOwn(ability.multipliers, attackType)) {
      multiplier *= ability.multipliers[attackType];
    }
  }

  return multiplier;
}

/**
 * Calculates the full defensive profile for a team of up to 6 Pokémon.
 * Pure function with no DOM access.
 *
 * @param {Array<{types: string[], considerAbility?: boolean, defensiveAbility?: string|null}>} team
 * @returns {{
 *   byType: Record<string, {
 *     type: {id: string, name: string, color: string},
 *     weak: number,
 *     resist: number,
 *     immune: number,
 *     neutral: number,
 *     isCritical: boolean,
 *     memberMultipliers: number[]
 *   }>,
 *   memberProfiles: Array<Record<string, number>>
 * }}
 */
export function calculateTeamDefense(team) {
  const activeMembers = Array.isArray(team) ? team.filter(Boolean) : [];
  const memberProfiles = activeMembers.map((member) => {
    const profile = {};
    const ability = member.considerAbility ? member.defensiveAbility : null;
    for (const atk of TYPES) {
      profile[atk.id] = getTypeMultiplier(member.types || [], atk.id, ability);
    }
    return profile;
  });

  const byType = {};
  for (const atk of TYPES) {
    let weak = 0;
    let resist = 0;
    let immune = 0;
    let neutral = 0;
    const memberMultipliers = [];

    for (const profile of memberProfiles) {
      const mult = profile[atk.id];
      memberMultipliers.push(mult);
      if (mult === 0) {
        immune += 1;
      } else if (mult > 1) {
        weak += 1;
      } else if (mult < 1) {
        resist += 1;
      } else {
        neutral += 1;
      }
    }

    byType[atk.id] = {
      type: atk,
      weak,
      resist,
      immune,
      neutral,
      isCritical: weak > resist + immune && weak >= 2,
      memberMultipliers,
    };
  }

  return { byType, memberProfiles };
}
