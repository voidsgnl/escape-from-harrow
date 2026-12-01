// Day/night cycle: day -> dusk -> night -> dawn -> day ...
// Only tracks time and phase. Everything that reacts (lighting, creature, HUD) lives in main.js.
// Phase lengths come from the level table in levels.js and change from day to day.

export const PHASES = ['day', 'dusk', 'night', 'dawn'];

export class DayNight {
  constructor() {
    this.dayCount = 1;
    this.phase = 'day';
    this.t = 0;              // seconds spent in the current phase
    this.lengths = { day: 120, dusk: 40, night: 75, dawn: 15 };   // replaced by setLengths()
    this.onPhase = null;     // (phase, dayCount) => void, called when a new phase begins
  }

  /** Use a level's phase lengths (seconds). Takes effect immediately. */
  setLengths(l) {
    this.lengths = { day: l.day, dusk: l.dusk, night: l.night, dawn: l.dawn };
  }

  get length() { return this.lengths[this.phase]; }
  get remaining() { return Math.max(0, this.length - this.t); }

  /** 0 = full daylight, 1 = full night. Ramps up through dusk and down through dawn. */
  get darkness() {
    const p = Math.min(1, this.t / this.length);
    switch (this.phase) {
      case 'day': return 0;
      case 'dusk': return p;
      case 'night': return 1;
      default: return 1 - p; // dawn
    }
  }

  update(dt) {
    this.t += dt;
    if (this.t >= this.length) this.next();
  }

  next() {
    this.phase = PHASES[(PHASES.indexOf(this.phase) + 1) % PHASES.length];
    this.t = 0;
    if (this.phase === 'day') this.dayCount++;
    if (this.onPhase) this.onPhase(this.phase, this.dayCount);
  }

  /** Wait out the night in a safe place. Does nothing outside of night. */
  skipToDawn() {
    if (this.phase === 'night') this.next();
  }

  /** Go back to the start of the current day (used when you die). Does not call onPhase. */
  restartDay() {
    this.phase = 'day';
    this.t = 0;
  }
}
