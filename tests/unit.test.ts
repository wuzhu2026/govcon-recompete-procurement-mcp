import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline } from '../src/pipeline.ts';
import { estimateUsd, computeOpportunityScore } from '../src/scoring.ts';
import { publishResults } from '../src/main.ts';
import { multilingual } from '../src/adapters/eu_ted.ts';
import { options, shift } from '../src/common.ts';
const today = '2026-01-01';
function mock(t: TestContext, reply: (url: string, body: any) => unknown) {
  return t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(
      (init.headers as Record<string, string>)['User-Agent'],
      'WuzhuGovConMcp/1.0 (wuzhu2026@gmail.com)',
    );
    assert.ok(init.signal);
    return Response.json(reply(url, init.body ? JSON.parse(String(init.body)) : null));
  });
}
test('USAspending includes existing contracts at both expiry boundaries', async (t) => {
  mock(t, (_, body) => {
    assert.equal(body.sort, 'Award Amount');
    assert.deepEqual(body.filters.time_period, [{ start_date: '2023-01-01', end_date: '2027-01-01' }]);
    assert.deepEqual(body.filters.award_amounts, [{ lower_bound: 100000 }]);
    assert.deepEqual(body.filters.keywords, ['cloud']);
    return {
      results: [29, 30, 365, 366, null].map((d) => ({
        'Award ID': String(d),
        'End Date': d ? shift(today, d) : null,
        'Recipient Name': 'Acme',
        'Award Amount': 5000000,
        Description: 'Cloud services',
        'NAICS Code': d === 30 ? '541511' : null,
        NAICS: { code: '541512' },
        generated_internal_id: 'CONT_' + d,
      })),
    };
  });
  const { opportunities } = await runPipeline(
    { sources: ['us_recompete'], keywords: ['cloud'], cpvOrNaicsPrefix: ['5415'] },
    today,
  );
  assert.deepEqual(
    opportunities.map((x) => x.daysUntilDeadlineOrExpiry),
    [30, 365],
  );
  assert.equal(opportunities[0].incumbentVendor, 'Acme');
  assert.ok(opportunities[0].sourceUrl.endsWith('/award/CONT_30'));
});
const uk = {
  ocid: 'ocds-b5fd17-test',
  parties: [{ roles: ['buyer'], name: 'Cloud Authority' }],
  tender: {
    title: 'Portal',
    description: '<b>Data</b>   centre',
    classification: { id: '72000000' },
    datePublished: '2025-12-29',
    tenderPeriod: { endDate: today + 'T10:00:00Z' },
  },
};
test('OCDS filters expiry and keywords, deduplicates and retains undisclosed value at zero', async (t) => {
  mock(t, () => ({
    releases: [
      uk,
      uk,
      { ...uk, ocid: 'old', tender: { ...uk.tender, tenderPeriod: { endDate: '2025-12-31' } } },
      { ...uk, ocid: 'other', buyer: { name: 'Council' } },
    ],
  }));
  const input = {
    sources: ['uk_contracts_finder'] as ['uk_contracts_finder'],
    keywords: ['CLOUD'],
    countries: ['GBR'],
  };
  const { opportunities } = await runPipeline(input, today);
  assert.equal(opportunities.length, 1);
  const [x] = opportunities;
  assert.equal(x.description, 'Data centre');
  assert.equal(x.estimatedValueUsd, null);
  assert.ok(x.sourceUrl.endsWith('/Notice/test'));
  assert.equal((await runPipeline({ ...input, minValueUsd: 1 }, today)).summary.total, 0);
});
test('TED selects languages, unique codes and earliest remaining lot', async (t) => {
  assert.equal(multilingual({ fra: ['Bonjour'], eng: [], en: 'Hello' }), 'Hello');
  mock(t, (_, body) => {
    assert.equal(body.query, 'publication-date >= 20251218 AND notice-type = cn-standard AND (FT ~ "cloud")');
    const notice = {
      'publication-number': '1-2026',
      'notice-title': { fra: 'Titre', eng: ['Cloud'] },
      'buyer-country': ['DEU'],
      'buyer-name': { deu: ['Bund'] },
      'classification-cpv': ['72', '72', '48'],
      'estimated-value-glo': [1000000],
      'estimated-value-cur-glo': ['EUR'],
      'publication-date': '2026-01-01+01:00',
      'deadline-receipt-tender-date-lot': ['2025-12-24', '2026-02-09', '2026-01-11+01:00'],
    };
    return {
      notices: [
        notice,
        { ...notice, 'publication-number': '2', 'deadline-receipt-tender-date-lot': ['2025-12-31'] },
      ],
    };
  });
  const { opportunities } = await runPipeline(
    { sources: ['eu_ted'], countries: ['DE'], keywords: ['cloud'] },
    today,
  );
  assert.equal(opportunities.length, 1);
  const [x] = opportunities;
  assert.deepEqual(x.classificationCodes, ['72', '48']);
  assert.equal(x.title, 'Cloud');
  assert.equal(x.buyerAgency, 'Bund');
  assert.equal(x.daysUntilDeadlineOrExpiry, 10);
  assert.equal(x.estimatedValueUsd, 1080000);
  assert.equal(x.opportunityScore, 95);
});
test('FX rates, score boundaries and tiers', () => {
  assert.equal(estimateUsd(100, 'GBP'), 127);
  assert.equal(estimateUsd(100, 'USD'), 100);
  assert.equal(estimateUsd(100, 'PLN'), null);
  const base = {
    estimatedValueUsd: 5e6,
    daysUntilDeadlineOrExpiry: 60,
    opportunityType: 'recompete_expiring_contract' as const,
    incumbentVendor: 'A',
    buyerAgency: '',
    classificationCodes: [],
    title: 'Software',
    description: 'Cloud',
  };
  for (const [days, points] of [
    [29, 0],
    [30, 12],
    [59, 12],
    [60, 20],
    [270, 20],
    [271, 12],
    [365, 12],
    [366, 0],
  ]) {
    const s = computeOpportunityScore({ ...base, daysUntilDeadlineOrExpiry: days }, ['software']);
    assert.equal(s.opportunityScore, 80 + points);
    assert.equal(s.opportunityTier, 'high');
  }
  const small = { ...base, estimatedValueUsd: 0, daysUntilDeadlineOrExpiry: null };
  assert.equal(computeOpportunityScore(small, ['cloud']).opportunityScore, 48);
  assert.equal(computeOpportunityScore(small).opportunityTier, 'standard');
  assert.equal(computeOpportunityScore(small, ['software']).opportunityTier, 'medium');
  assert.equal(options({ maxTotalResults: 110 }).maxTotalResults, 100);
});
test('two retries isolate failure and billing follows final ranked output', async (t) => {
  const fetch = mock(t, (url) => {
    if (url.includes('ted.europa.eu')) throw Error('offline');
    return {
      releases: [1000000, 2000000, 50000].map((n) => ({
        ...uk,
        ocid: String(n),
        tender: { ...uk.tender, minValue: { amount: n, currency: 'GBP' } },
      })),
    };
  });
  const result = await runPipeline(
    { sources: ['uk_contracts_finder', 'eu_ted'], maxTotalResults: 1, minOpportunityScore: 55 },
    today,
  );
  assert.equal(fetch.mock.callCount(), 4);
  assert.match(result.summary.warnings[0], /eu_ted.*offline/);
  const events: string[] = [];
  await publishResults(result, {
    async pushData(x, event) {
      events.push(x.id + ' ' + event);
    },
    async setValue() {},
  });
  assert.deepEqual(events, ['uk:2000000 procurement-opportunity']);
});
test('zero matches write OUTPUT without billable events', async (t) => {
  mock(t, () => ({ releases: [uk] }));
  const result = await runPipeline({ sources: ['uk_contracts_finder'], countries: ['US'] }, today);
  let saved = false;
  await publishResults(result, {
    async pushData() {
      assert.fail('Unexpected charge');
    },
    async setValue(key, value) {
      assert.equal(key, 'OUTPUT');
      assert.equal(value.total, 0);
      saved = true;
    },
  });
  assert.ok(saved);
});
