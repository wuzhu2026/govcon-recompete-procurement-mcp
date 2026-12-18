import { setTimeout as delay } from 'node:timers/promises';
import { sources, type ActorInput, type Options } from './types.ts';
import { country } from './country.ts';

export function options(input: ActorInput = {}): Options {
  function number(value: number | undefined, fallback: number, min: number, max = Number.MAX_VALUE) {
    return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value!))) : fallback;
  }
  const list = (items: string[] = []) => [...new Set(items.map((x) => x.trim()).filter(Boolean))];
  return {
    sources: [...new Set(input.sources ?? sources)].filter((s) => sources.includes(s)),
    keywords: list(input.keywords),
    countries: list(input.countries).map(country),
    cpvOrNaicsPrefix: list(input.cpvOrNaicsPrefix),
    daysBack: number(input.daysBack, 14, 1, 90),
    recompeteMinDaysOut: number(input.recompeteMinDaysOut, 30, 0, 730),
    recompeteMaxDaysOut: number(input.recompeteMaxDaysOut, 365, 7, 1095),
    minValueUsd: Math.max(0, amount(input.minValueUsd) ?? 0),
    maxResultsPerSource: number(input.maxResultsPerSource, 15, 1, 50),
    maxTotalResults: number(input.maxTotalResults, 30, 1, 100),
    minOpportunityScore: number(input.minOpportunityScore, 0, 0, 100),
  };
}
export function clean(x: unknown) {
  return String(x ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
export function date(x: unknown) {
  const d = clean(x).match(/^\d{4}-\d\d-\d\d(?=$|T|[+ -])/)?.[0];
  return d && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().startsWith(d) ? d : null;
}
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
export function amount(v: unknown) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}
export function strings(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(strings);
  if (v && typeof v === 'object') return Object.values(v).flatMap(strings);
  return [clean(v)].filter(Boolean);
}
export function codes(v: unknown) {
  return [...new Set(strings(v))].slice(0, 10);
}
export function matches(s: string, words: string[]) {
  return words.some((w) => s.toLowerCase().includes(w.toLowerCase()));
}

// Keep the timeout active until the full JSON body has been consumed.
export async function rows(url: string, key: string, body?: object): Promise<Record<string, any>[]> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        headers: {
          'User-Agent': 'WuzhuGovConMcp/1.0 (wuzhu2026@gmail.com)',
          ...(body && { 'Content-Type': 'application/json' }),
        },
        method: body ? 'POST' : 'GET',
        body: JSON.stringify(body),
      });
      if (!response.ok) throw Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 240)}`);
      const data = (await response.json()) as Record<string, unknown>;
      const result = data[key];
      if (!Array.isArray(result)) throw Error('Missing response array ' + key);
      return result.filter((x) => x && typeof x === 'object');
    } catch (error) {
      if (attempt === 2) throw error;
      await delay(300 * 2 ** attempt);
    }
  }
}
