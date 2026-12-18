import { usRecompete } from './adapters/us_usaspending.ts';
import { ukContractsFinder } from './adapters/uk_contracts_finder.ts';
import { euTed } from './adapters/eu_ted.ts';
import { options } from './common.ts';
import { computeOpportunityScore, estimateUsd } from './scoring.ts';
import {
  sources,
  type ActorInput,
  type ProcurementOpportunity,
  type SourceName,
  type Adapter,
} from './types.ts';
const adapters: Record<SourceName, Adapter> = {
  us_recompete: usRecompete,
  uk_contracts_finder: ukContractsFinder,
  eu_ted: euTed,
};
export async function runPipeline(input: ActorInput = {}, today = new Date().toISOString().slice(0, 10)) {
  const o = options(input);
  const warnings: string[] = [];
  const skipped: string[] = sources.filter((s) => !o.sources.includes(s)).map((s) => s + ': disabled');
  const counts = { us_recompete: 0, uk_contracts_finder: 0, eu_ted: 0 };
  const batches = await Promise.all(
    o.sources.map(async (source) => {
      try {
        const candidates = await adapters[source](o, today);
        return candidates.flatMap((item) => {
          const estimatedValueUsd = estimateUsd(item.valueAmount, item.valueCurrency);
          if (
            (o.minValueUsd > 0 && (estimatedValueUsd === null || estimatedValueUsd < o.minValueUsd)) ||
            (o.countries.length && !o.countries.includes(item.countryCode)) ||
            (o.cpvOrNaicsPrefix.length &&
              !item.classificationCodes.some((c) => o.cpvOrNaicsPrefix.some((p) => c.startsWith(p))))
          )
            return [];
          const daysUntilDeadlineOrExpiry = item.deadlineOrExpiryDate
            ? (Date.parse(item.deadlineOrExpiryDate) - Date.parse(today)) / 86400000
            : null;
          const base = { ...item, estimatedValueUsd, daysUntilDeadlineOrExpiry };
          const score = computeOpportunityScore(base, o.keywords);
          return score.opportunityScore < o.minOpportunityScore
            ? []
            : [{ ...base, ...score, description: item.description.slice(0, 800) }];
        });
      } catch (error) {
        warnings.push(source + ': ' + String(error));
        return [];
      }
    }),
  );
  const sorted = batches
    .flat()
    .sort(
      (a, b) =>
        b.opportunityScore - a.opportunityScore ||
        (b.estimatedValueUsd ?? -Infinity) - (a.estimatedValueUsd ?? -Infinity) ||
        a.id.localeCompare(b.id),
    );
  const seen = new Set<string>();
  const opportunities: ProcurementOpportunity[] = [];
  for (const item of sorted) {
    if (seen.has(item.id) || counts[item.source] >= o.maxResultsPerSource) continue;
    seen.add(item.id);
    counts[item.source]++;
    opportunities.push(item);
    if (opportunities.length >= o.maxTotalResults) break;
  }
  for (const source of o.sources) if (!counts[source]) skipped.push(source + ': no results retained');
  return { opportunities, summary: { today, total: opportunities.length, counts, skipped, warnings } };
}
