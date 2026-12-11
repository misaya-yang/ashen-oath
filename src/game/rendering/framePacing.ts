const MAX_STEPS_PER_DISPLAY = 5;
const TICKS_PER_MILLISECOND = 60 / 1000;

/**
 * Carry elapsed time in simulation ticks (1.0 = one fixed 60 Hz update).
 * After a stall discard only whole steps beyond the catch-up ceiling. Keeping
 * the sub-step remainder keeps the camera and the actors on the same phase
 * when displays resume. Never sample input more than five times in one frame.
 */
export function displayTickBudget(phase: number, deltaMs: number): number {
  const total = phase + Math.max(0, Math.min(100, deltaMs)) * TICKS_PER_MILLISECOND;
  // A mathematically whole 60 Hz tick can be a few ulps below an integer.
  const whole = Math.floor(total + 1e-9);
  return Math.min(whole, MAX_STEPS_PER_DISPLAY) + Math.max(0, total - whole);
}
