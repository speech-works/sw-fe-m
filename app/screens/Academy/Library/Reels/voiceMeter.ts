/** How loud you are now (0 to 1) and how much of the word is lit (0 to 1). */
export interface Heard {
  level: number;
  lit: number;
}

/** The first readings, while the microphone wakes up, say nothing about the room. */
const SETTLE = 4;
/** About 5 seconds at one reading every 50 to 65 ms. */
const MEMORY = 80;
/** The teacher's last word still fades when the microphone opens. Listening starts at the first rise, in dB. */
const RISE = 4;
/** A held sound or a quiet room falls less than that in this many readings. A fading voice falls much more. */
const HELD = 6;
/** A voice is at least this much louder than the room, in dB. */
const ABOVE_ROOM = 12;
/** Below this it is never a voice, however quiet the room is. */
const SILENCE = -38;
/** A room sound far below your own voice is not your voice. */
const BELOW_VOICE = 15;

/**
 * Turns loudness readings (dB) into light.
 *
 * The room is the quietest tenth of the last seconds, so a fan or a street does
 * not light the word by itself. It looks back every time: if you spoke before
 * the first quiet moment, the light catches up. Silence never takes light away.
 */
export function createVoiceMeter(letters: number) {
  // Loud moments that fill the word: a single sound is short, a sentence is long.
  const need = Math.max(3, Math.min(18, letters * 1.4));
  const recent: number[] = [];
  let readings = 0;
  let lowest = 0;
  const first: number[] = [];
  let started = false;
  let lit = 0;
  /** Voice that is older than the memory. */
  let before = 0;

  return (db: number): Heard => {
    readings += 1;
    if (readings <= SETTLE) return { level: 0, lit };
    if (!started) {
      lowest = Math.min(lowest, db);
      first.push(db);
      const rose = db >= lowest + RISE;
      const held =
        first.length > HELD && first[first.length - 1 - HELD] - db < RISE;
      if (!rose && !held) return { level: 0, lit };
      started = true;
      if (rose) recent.push(lowest);
    }
    recent.push(db);

    const sorted = [...recent].sort((a, b) => a - b);
    const room = sorted[Math.floor(sorted.length / 10)];
    const line = Math.max(
      SILENCE,
      room + ABOVE_ROOM,
      sorted[sorted.length - 1] - BELOW_VOICE,
    );
    const spoke = before + recent.filter((d) => d > line).length;
    lit = Math.max(lit, Math.min(1, spoke / need));

    if (recent.length > MEMORY && recent.shift()! > line) before += 1;
    return {
      level: db > line ? Math.max(0, Math.min(1, (db + 42) / 32)) : 0,
      lit,
    };
  };
}
