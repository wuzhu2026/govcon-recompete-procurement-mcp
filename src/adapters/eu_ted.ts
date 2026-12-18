import { amount, clean, codes, date, rows, shift, strings } from '../common.ts';
import { country } from '../country.ts';
import type { Adapter, Candidate } from '../types.ts';

export function multilingual(value: unknown) {
  const map = value as { eng?: unknown; en?: unknown } | null;
  return strings(map?.eng)[0] || strings(map?.en)[0] || strings(value)[0] || '';
}
export const euTed: Adapter = async (o, today) => {
  const from = shift(today, -o.daysBack);
  let query = 'publication-date >= ' + from.replaceAll('-', '') + ' AND notice-type = cn-standard';
  if (o.keywords.length)
    query += ' AND (' + o.keywords.map((k) => 'FT ~ ' + JSON.stringify(k)).join(' OR ') + ')';
  const notices = await rows('https://api.ted.europa.eu/v3/notices/search', 'notices', {
    query,
    fields: [
      'publication-number',
      'publication-date',
      'notice-title',
      'buyer-name',
      'buyer-country',
      'classification-cpv',
      'deadline-receipt-tender-date-lot',
      'estimated-value-glo',
      'estimated-value-cur-glo',
      'links',
    ],
    limit: Math.min(100, Math.max(30, o.maxResultsPerSource * 2)),
  });
  const result: Candidate[] = [];
  for (const r of notices) {
    const publicationNumber = clean(r['publication-number']),
      publishedDate = date(r['publication-date']);
    if (!publicationNumber || (publishedDate && publishedDate < from)) continue;
    const dates = strings(r['deadline-receipt-tender-date-lot'])
      .map(date)
      .filter((d): d is string => !!d)
      .sort();
    const expiry = dates.find((d) => d >= today);
    if (dates.length && !expiry) continue;
    result.push({
      id: 'eu:' + publicationNumber,
      source: 'eu_ted',
      opportunityType: 'active_public_tender',
      jurisdiction: 'EU',
      countryCode: country(multilingual(r['buyer-country'])),
      title: multilingual(r['notice-title']) || publicationNumber,
      description: multilingual(r['notice-description']),
      buyerAgency: multilingual(r['buyer-name']),
      incumbentVendor: null,
      classificationCodes: codes(r['classification-cpv']),
      publishedDate,
      deadlineOrExpiryDate: expiry ?? null,
      valueAmount: amount(multilingual(r['estimated-value-glo'])),
      valueCurrency: multilingual(r['estimated-value-cur-glo']).toUpperCase() || null,
      sourceUrl: clean(r.links?.html?.ENG) || 'https://ted.europa.eu/en/notice/-/detail/' + publicationNumber,
      rawReference: { publicationNumber },
    });
  }
  return result;
};
