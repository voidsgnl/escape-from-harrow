import { CFG } from './creature.js';

// Each day is a level. Day 1 is level 1; surviving its night starts day 2 (level 2), and so on.
// After the last row the difficulty stays at the last row, but the day counter keeps going.
//
// Design target: every level is possible, none is easy. Nights get longer, days get shorter,
// the creature gets faster, sharper and better at hearing, and there is less fuel to find.
//
// Fuel check (seconds of light needed per night = (dusk + night + dawn) * burn):
//   L1 115, L2 130, L3 160, L4 184, L5+ 210.  Fuel found per day = cans * 60.
//   L1 240, L2 240, L3 180, L4 180, L5+ 180.
// So levels 1 and 2 have slack, level 3 onwards slowly eats the tank, and by about day 7 or 8
// the lamp can't keep up. Players must be efficient, and eventually the ending (Phase 7) is the way out.
//
// The creature's chase speed stays below the player's sprint (4.8) so escape is always possible.
export const LEVELS = [
  { day: 120, dusk: 40, night: 60,  dawn: 15, burn: 1.0,  cans: 4, chase: 3.6, sightLit: 12, sightDark: 5,   hear: 0.85, react: 0.9,  lose: 4,
    note: 'Find fuel in the supply room. Be back before dark.' },
  { day: 110, dusk: 40, night: 75,  dawn: 15, burn: 1.0,  cans: 4, chase: 4.0, sightLit: 14, sightDark: 6,   hear: 1.0,  react: 0.7,  lose: 5,
    note: 'The nights are longer now.' },
  { day: 100, dusk: 40, night: 90,  dawn: 15, burn: 1.1,  cans: 3, chase: 4.2, sightLit: 15, sightDark: 6.5, hear: 1.1,  react: 0.55, lose: 5.5,
    note: 'It hears more than it did. There is less fuel to find.' },
  { day: 90,  dusk: 40, night: 105, dawn: 15, burn: 1.15, cans: 3, chase: 4.4, sightLit: 16, sightDark: 7,   hear: 1.2,  react: 0.45, lose: 6,
    note: 'It reacts faster. The nights keep growing.' },
  { day: 80,  dusk: 40, night: 120, dawn: 15, burn: 1.2,  cans: 3, chase: 4.5, sightLit: 17, sightDark: 7.5, hear: 1.3,  react: 0.35, lose: 6.5,
    note: 'It is as fast and as sharp as it gets. Survive.' },
];

/** The difficulty row for a day number (1-based). Days past the table use the last row. */
export function levelFor(day) {
  return LEVELS[Math.min(Math.max(day, 1), LEVELS.length) - 1];
}

/** Push a level's creature numbers into the creature's tuning table. */
export function applyCreatureLevel(l) {
  CFG.speed.chase = l.chase;
  CFG.speed.chaseBlind = l.chase * 0.75;   // slower while it is only following your trail
  CFG.sightLit = l.sightLit;
  CFG.sightDark = l.sightDark;
  CFG.reactTime = l.react;
  CFG.loseTime = l.lose;
}
