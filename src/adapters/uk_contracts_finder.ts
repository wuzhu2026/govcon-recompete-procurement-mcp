import { amount, clean, codes, date, matches, rows, shift } from '../common.ts';
import type { Adapter, Candidate } from '../types.ts';

export const ukContractsFinder: Adapter = async (o, today) => {
  const from = shift(today, -o.daysBack);
  const releases = await rows(
    `https://www.contractsfinder.service.gov.uk/Published/Notices/OCDS/Search?publishedFrom=${from}T00:00:00Z&stages=tender&limit=100`,
    'releases',
  );
  const result: Candidate[] = [];
  for (const r of releases) {
    const t = r.tender,
      ocid = clean(r.ocid);
    if (!t || !ocid) continue;
    const expiry = date(t.tenderPeriod?.endDate),
      publishedDate = date(t.datePublished ?? r.date);
    if ((expiry && expiry < today) || (publishedDate && publishedDate < from)) continue;
    const title = clean(t.title) || ocid,
      description = clean(t.description);
    const buyerAgency =
      clean(r.buyer?.name) ||
      clean(r.parties?.find((p: { roles?: string[] }) => p.roles?.includes('buyer'))?.name);
    if (o.keywords.length && !matches([title, description, buyerAgency].join(' '), o.keywords)) continue;
    const value = [t.value, t.minValue, t.maxValue].find((v) => amount(v?.amount ?? v) !== null);
    result.push({
      id: 'uk:' + ocid,
      source: 'uk_contracts_finder',
      opportunityType: 'active_public_tender',
      jurisdiction: 'UK',
      countryCode: 'GB',
      title,
      description,
      buyerAgency,
      incumbentVendor: null,
      classificationCodes: codes(t.classification?.id),
      publishedDate,
      deadlineOrExpiryDate: expiry,
      valueAmount: amount(value?.amount ?? value),
      valueCurrency: clean(value?.currency || t.value?.currency || 'GBP').toUpperCase(),
      sourceUrl:
        clean(t.documents?.[0]?.url) ||
        'https://www.contractsfinder.service.gov.uk/Notice/' + ocid.replace(/^ocds-b5fd17-/, ''),
      rawReference: { ocid },
    });
  }
  return result;
};
