// A small seeded random number maker: the same seed always gives the same numbers (0–1)
export function seeded(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483646 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
