import { amount, clean, codes, date, rows, shift } from '../common.ts';
import type { Adapter, Candidate } from '../types.ts';

export const usRecompete: Adapter = async (o, today) => {
  const start = new Date(today);
  start.setUTCFullYear(start.getUTCFullYear() - 3);
  const low = shift(today, o.recompeteMinDaysOut),
    high = shift(today, o.recompeteMaxDaysOut);
  const awards = await rows('https://api.usaspending.gov/api/v2/search/spending_by_award/', 'results', {
    fields: [
      'Award ID',
      'Recipient Name',
      'Start Date',
      'End Date',
      'Award Amount',
      'Awarding Agency',
      'Awarding Sub Agency',
      'Contract Award Type',
      'Description',
      'NAICS Code',
      'Place of Performance State Code',
      'generated_internal_id',
      'NAICS',
    ],
    filters: {
      award_type_codes: ['A', 'B', 'C', 'D'],
      time_period: [{ start_date: start.toISOString().slice(0, 10), end_date: high }],
      award_amounts: [{ lower_bound: o.minValueUsd || 100000 }],
      ...(o.keywords.length && { keywords: o.keywords }),
    },
    limit: Math.min(100, Math.max(40, o.maxResultsPerSource * 3)),
    sort: 'Award Amount',
    order: 'desc',
  });
  const result: Candidate[] = [];
  for (const r of awards) {
    const awardId = clean(r['Award ID']),
      generatedInternalId = clean(r.generated_internal_id) || undefined;
    const expiry = date(r['End Date']);
    if (!awardId || !expiry || expiry < low || expiry > high) continue;
    const description = clean(r.Description);
    result.push({
      id: 'us:' + awardId,
      source: 'us_recompete',
      opportunityType: 'recompete_expiring_contract',
      jurisdiction: 'US',
      countryCode: 'US',
      title: description.slice(0, 180) || [r['Contract Award Type'], awardId].filter(Boolean).join(' '),
      description,
      buyerAgency: clean(r['Awarding Agency']) || clean(r['Awarding Sub Agency']),
      incumbentVendor: clean(r['Recipient Name']) || null,
      classificationCodes: codes(r['NAICS Code'] ?? r.NAICS?.code),
      publishedDate: date(r['Start Date']),
      deadlineOrExpiryDate: expiry,
      valueAmount: amount(r['Award Amount']),
      valueCurrency: 'USD',
      sourceUrl: generatedInternalId
        ? 'https://www.usaspending.gov/award/' + generatedInternalId
        : 'https://www.usaspending.gov/search',
      rawReference: { awardId, generatedInternalId },
    });
  }
  return result;
};
