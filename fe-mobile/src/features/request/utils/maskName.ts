/**
 * Names stay private while help is under way: only the first and last letter of each
 * word show, e.g. "Anita" → "A•••a", "Ravi Kumar" → "R••i K•••r".
 */
export function maskName(full: string | null | undefined, fallback = 'Someone'): string {
  const words = (full ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  return words
    .map((w) => {
      const first = w[0].toUpperCase();
      if (w.length === 1) return first;
      if (w.length === 2) return `${first}•`;
      return `${first}${'•'.repeat(Math.min(3, w.length - 2))}${w[w.length - 1]}`;
    })
    .join(' ');
}
