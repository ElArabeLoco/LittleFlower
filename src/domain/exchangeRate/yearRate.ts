/**
 * The exchange rate a month uses, given the rates recorded by hand.
 *
 * A rate covers its whole calendar year: a month without its own rate uses the
 * closest earlier month of the same year and, when there is none, the closest
 * later one. It never crosses into another year. Nothing is copied to the other
 * months, so correcting a rate also corrects every month that relies on it.
 */
export function resolveYearRate<T extends { month: string }>(rates: readonly T[], month: string): T | null {
  const year = month.slice(0, 4);
  let earlier: T | null = null;
  let later: T | null = null;

  for (const rate of rates) {
    if (rate.month === month) return rate;
    if (rate.month.slice(0, 4) !== year) continue;
    if (rate.month < month) {
      if (!earlier || rate.month > earlier.month) earlier = rate;
    } else if (!later || rate.month < later.month) {
      later = rate;
    }
  }

  return earlier ?? later;
}
