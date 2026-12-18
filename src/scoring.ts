import { matches } from './common.ts';
import type { ProcurementOpportunity } from './types.ts';
const rates = new Map([
  ['USD', 1],
  ['GBP', 1.27],
  ['EUR', 1.08],
]);
export function estimateUsd(amount: number | null, currency: string | null) {
  const rate = rates.get(currency ?? '');
  return rate && amount !== null ? Math.round(amount * rate * 100) / 100 : null;
}
export function computeOpportunityScore(
  item: Pick<
    ProcurementOpportunity,
    | 'estimatedValueUsd'
    | 'daysUntilDeadlineOrExpiry'
    | 'opportunityType'
    | 'incumbentVendor'
    | 'buyerAgency'
    | 'classificationCodes'
    | 'title'
    | 'description'
  >,
  keywords: string[] = [],
) {
  let score = 25;
  const scoreReasons = ['Base +25'];
  function add(label: string, points: number) {
    if (points) {
      score += points;
      scoreReasons.push(label + ' +' + points);
    }
  }
  const v = item.estimatedValueUsd ?? 0;
  add('Estimated USD value', v >= 5e6 ? 25 : v >= 1e6 ? 20 : v >= 250000 ? 14 : v >= 50000 ? 8 : 0);
  const d = item.daysUntilDeadlineOrExpiry ?? -1;
  const us = item.opportunityType === 'recompete_expiring_contract';
  const [start, best, end, last] = us ? [30, 60, 270, 365] : [3, 10, 60, 120];
  add(
    us ? 'Recompete window' : 'Tender window',
    d >= best && d <= end ? 20 : d >= start && d <= last ? 12 : 0,
  );
  if (item.incumbentVendor || (item.buyerAgency && item.classificationCodes.length))
    add(item.incumbentVendor ? 'Known incumbent' : 'Buyer and classification', 15);
  if (!keywords.length) add('No keyword filter', 5);
  else if (matches(item.title, keywords)) add('Title match', 15);
  else if (matches(item.description, keywords)) add('Description match', 8);
  const opportunityTier: ProcurementOpportunity['opportunityTier'] =
    score >= 75 ? 'high' : score >= 55 ? 'medium' : 'standard';
  return { opportunityScore: Math.min(100, Math.max(0, score)), opportunityTier, scoreReasons };
}
