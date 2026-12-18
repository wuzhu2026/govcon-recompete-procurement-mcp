import { parseArgs } from 'node:util';
import { runPipeline } from './pipeline.ts';
const lists = ['sources', 'keywords', 'countries', 'cpv-or-naics-prefix'];
const numbers = [
  'days-back',
  'recompete-min-days-out',
  'recompete-max-days-out',
  'min-value-usd',
  'max-results-per-source',
  'max-total-results',
  'min-opportunity-score',
];
const { values } = parseArgs({
  options: {
    ...Object.fromEntries([...lists, ...numbers].map((k) => [k, { type: 'string' as const }])),
    json: { type: 'boolean' },
  },
});
const input = Object.fromEntries(
  Object.entries(values)
    .filter(([k]) => k !== 'json')
    .map(([k, v]) => [
      k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()),
      lists.includes(k) ? String(v).split(',') : Number(v),
    ]),
);
const result = await runPipeline(input);
if (values.json) console.log(JSON.stringify(result, null, 2));
else {
  console.table(result.opportunities, [
    'id',
    'title',
    'estimatedValueUsd',
    'deadlineOrExpiryDate',
    'opportunityScore',
  ]);
  console.log(result.summary);
}
