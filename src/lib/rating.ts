/** How many 5-star reviews lift an average of `rating` over `count` reviews to `target`. null when 5-star reviews can never reach it. */
export function fiveStarsNeeded(rating: number, count: number, target: number): number | null {
  if (target <= rating) return 0;
  if (target >= 5) return null;
  // The small subtraction keeps an exact whole answer from being rounded up by floating point noise.
  return Math.max(0, Math.ceil((count * (target - rating)) / (5 - target) - 1e-9));
}
