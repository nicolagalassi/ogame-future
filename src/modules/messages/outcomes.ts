/** Expedition outcomes as the inbox shows them: a drawn symbol each, and the ones the found things already say. */
import type { IconName } from '../../core/icons';

/** The symbol beside each expedition outcome (core/icons). */
export const OUTCOME_ICON: Partial<Record<string, IconName>> = {
  nothing: 'empty', trader: 'trader', item: 'crate', blackhole: 'vortex', early: 'rewind', late: 'clock', pirate: 'pirate', alien: 'alien',
  lifeform: 'helix', artefact: 'gem', resource: 'planet', darkmatter: 'planet', ship: 'fleet', unknown: 'help',
};

/** Expedition outcomes the found things already make plain: no outcome word for these. */
export const SELF_EVIDENT = new Set(['resource', 'darkmatter', 'ship', 'artefact', 'lifeform']);
