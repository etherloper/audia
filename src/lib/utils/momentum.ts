/**
 * Physics for flinging a row with the mouse: how fast the pointer was moving
 * when it let go, and how that speed dies away afterwards.
 */

export type PointerSample = { t: number; x: number };

/** Only the last stretch of the drag counts towards the fling speed. */
const VELOCITY_WINDOW_MS = 100;
/** Holding still this long before letting go cancels the fling. */
const HOLD_CANCELS_MS = 60;
/** Fastest fling, in px/ms, so a wild flick doesn't fly off the end. */
export const MAX_VELOCITY = 5;
/** Below this speed (px/ms) the glide stops. */
export const STOP_VELOCITY = 0.03;
/** Time constant of the exponential slow-down; a fling travels about v₀ × τ. */
const DECAY_TAU_MS = 325;

/** Pointer speed in px/ms at release (positive = moving right). */
export function releaseVelocity(samples: readonly PointerSample[], releasedAt: number): number {
  const last = samples[samples.length - 1];
  if (!last || releasedAt - last.t > HOLD_CANCELS_MS) return 0;
  const recent = samples.filter((s) => last.t - s.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  if (!first || last.t <= first.t) return 0;
  const v = (last.x - first.x) / (last.t - first.t);
  return Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, v));
}

/** Velocity after `dtMs` more of gliding. */
export function decayVelocity(v: number, dtMs: number): number {
  return v * Math.exp(-dtMs / DECAY_TAU_MS);
}
