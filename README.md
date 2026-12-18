# Cross-Atlantic GovCon Recompete & Public Procurement Intelligence MCP

Find US federal contracts approaching expiry alongside UK and European tender notices. Each result includes the buyer, a link to the official record, the relevant date and a breakdown of its score. US awards also identify the incumbent when disclosed.

- [Apify Store](https://apify.com/wuzhu/govcon-recompete-procurement-mcp)
- [Apify MCP endpoint](https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp)

## Run a search

Use the Actor input in Apify or add the MCP endpoint to your client and authenticate with Apify. The hosted MCP integration runs the Actor on demand. A useful first request is “Find software contracts expiring in the US in 60–270 days and recent UK and EU software tenders. Show the buyer, incumbent, key date and official link.”

```json
{
  "keywords": ["software"],
  "daysBack": 14,
  "recompeteMinDaysOut": 60,
  "recompeteMaxDaysOut": 270,
  "maxResultsPerSource": 5,
  "maxTotalResults": 12
}
```

Each final dataset row triggers one `procurement-opportunity` event at **$0.008**. Twelve rows cost $0.096 in result events. Filtered records, duplicates and empty runs trigger zero additional events.

## Inputs

| Field | Default | Behavior |
| --- | --- | --- |
| sources | All three | Select from `us_recompete`, `uk_contracts_finder`, `eu_ted`. |
| keywords | [] | Search terms sent to USAspending and TED. UK matching accepts any case-insensitive substring in title, description or buyer. |
| daysBack | 14 | UK and EU publication lookback, 1–90 days. |
| recompeteMinDaysOut | 30 | Earliest US expiry, 0–730 days ahead. |
| recompeteMaxDaysOut | 365 | Latest US expiry, 7–1095 days ahead. Both boundaries are inclusive. |
| minValueUsd | 0 | A positive minimum excludes missing or unconvertible amounts. At zero the US search still applies a $100,000 floor. |
| countries | [] | ISO alpha-2 or alpha-3 codes, e.g. US, GB, DE or FRA. |
| cpvOrNaicsPrefix | [] | Match any code prefix, e.g. "72" or "5415". |
| maxResultsPerSource | 15 | 1–50 retained rows per source. |
| maxTotalResults | 30 | 1–100 rows across all sources. |
| minOpportunityScore | 0 | Inclusive threshold from 0 to 100. |

## Reading results

The default dataset holds one row per stable ID. Rows are ranked by descending score, then descending estimated USD value. The `OUTPUT` key in the default key-value store contains the UTC reference date, total, final counts by source, skipped sources and warnings. Check warnings before interpreting an empty search. Each source runs concurrently with a 15-second timeout per attempt and two retries.

| Source | ID | Interpretation |
| --- | --- | --- |
| [USAspending](https://www.usaspending.gov/search) | us:AwardID | The award start date fills publishedDate. The title comes from the award description. End Date is a prospecting signal. Confirm any follow-on procurement with the buyer. |
| [Contracts Finder](https://www.contractsfinder.service.gov.uk/) | uk:ocid | Tender deadline and published value, falling back to the minimum and then maximum disclosed value. |
| [TED](https://ted.europa.eu/) | eu:publication-number | English title and buyer preferred. The earliest remaining valid lot deadline is shown. Check individual lots for exact submission times. |

The Actor checks one bounded page per source, up to 100 records each. Narrow filters can return fewer rows than requested. Dates use calendar days against UTC today. Notices with no valid deadline can appear with a null deadline. Descriptions are capped at 800 characters and may be empty when the source omits them. Each record includes up to ten unique classification codes and the original identifiers in `rawReference`.

The original amount and currency stay in `valueAmount` and `valueCurrency`. Fixed comparison rates are USD 1.00, GBP 1.27 and EUR 1.08 in US dollars per unit. Other currencies and missing amounts yield a null `estimatedValueUsd`. An award amount describes the current contract and may differ from a future solicitation budget.

## Scoring

Start at 25 and add the highest applicable bonus in each category. The score is capped at 100. High starts at 75, medium at 55 and standard covers lower scores.

| Signal | Points |
| --- | --- |
| Estimated USD value | +8 at $50k, +14 at $250k, +20 at $1M, +25 at $5M |
| US expiry | +20 for 60–270 days, +12 for 30–59 or 271–365 |
| UK or EU deadline | +20 for 10–60 days, +12 for 3–9 or 61–120 |
| Record completeness | +15 for a known incumbent or a named buyer with classification codes |
| Relevance | +15 for a title match, +8 for a description match, +5 when no keywords are supplied |

## Local development

Use Node.js 20 or later. The Docker build uses Node.js 22. The CLI reads comma-separated lists and prints a table unless you pass `--json`.

```sh
npm install
npm test
npm run smoke:live
npm run cli -- --keywords software,cloud --countries US,GB,DE --max-total-results 10 --json
npm start
```

Unit tests use offline fixtures. The live test queries all three official services with “software” and requires valid results from at least two. The CLI and tests do not publish dataset events. The Actor entry point reads Apify input and writes the dataset and summary.
