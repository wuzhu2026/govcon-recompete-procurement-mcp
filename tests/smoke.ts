import assert from 'node:assert/strict';
import { runPipeline } from '../src/pipeline.ts';
const { opportunities, summary } = await runPipeline({
  keywords: ['software'],
  maxResultsPerSource: 5,
  maxTotalResults: 12,
});
console.log(summary);
assert.ok(
  Object.values(summary.counts).filter((n) => n > 0).length >= 2,
  'Expected live results from at least two sources',
);
assert.ok(opportunities.length <= 12 && Object.values(summary.counts).every((n) => n <= 5));
assert.equal(new Set(opportunities.map((o) => o.id)).size, opportunities.length);
for (const x of opportunities) {
  assert.match(x.id, /^(us|uk|eu):.+/);
  assert.ok(x.title && x.description.length <= 800, x.id);
  assert.match(x.countryCode, /^[A-Z]{2,3}$/);
  assert.ok(Number.isInteger(x.opportunityScore) && x.opportunityScore >= 0 && x.opportunityScore <= 100);
  assert.ok(
    x.classificationCodes.length <= 10 &&
      new Set(x.classificationCodes).size === x.classificationCodes.length,
  );
  assert.equal(new URL(x.sourceUrl).protocol, 'https:');
  for (const d of [x.publishedDate, x.deadlineOrExpiryDate])
    if (d !== null) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  const days = x.daysUntilDeadlineOrExpiry;
  assert.ok(days === null || (Number.isInteger(days) && days >= 0));
  if (x.source === 'us_recompete') assert.ok(days !== null && days >= 30 && days <= 365);
  for (const v of [x.valueAmount, x.estimatedValueUsd]) assert.ok(v === null || Number.isFinite(v));
}
console.log('Live validation passed. Fatal errors: 0');
