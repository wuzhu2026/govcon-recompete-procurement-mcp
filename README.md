# Cross-Atlantic GovCon Recompete & Public Procurement Intelligence MCP — by Wuzhu

[![Apify Store](https://img.shields.io/badge/Apify%20Store-wuzhu%2Fgovcon--recompete--procurement--mcp-00B2FF?logo=apify&logoColor=white)](https://apify.com/wuzhu/govcon-recompete-procurement-mcp)

Part of the [Wuzhu MCP Hub](https://wuzhu2026.github.io/mcp.html) (`io.github.wuzhu2026/govcon-recompete-procurement-mcp`).

Find US federal contracts approaching expiry alongside UK and European tender notices. Each result includes the buyer, a link to the official record, the relevant date and a breakdown of its score. US awards also identify the incumbent when disclosed.

[Expiring federal IT contracts sample (NAICS 5415)](https://wuzhu2026.github.io/notes/expiring-federal-it-contracts-naics-5415.html) — View the table for free. Official public sources include USAspending, Contracts Finder and TED. Hosted searches are billed per returned opportunity.

## Quick Try — 1 procurement lead

1. Open the [Apify Store listing](https://apify.com/wuzhu/govcon-recompete-procurement-mcp), click **Try** or **Start** and sign in to Apify. No MCP setup is needed.
2. In **Input → JSON**, replace the entire input with this query.

```json
{"keywords":["software"],"maxResultsPerSource":1,"maxTotalResults":1}
```

**Base price** (pay per event) — $0.008/opportunity ($8/1,000 opportunities). Eligible Apify subscribers may see Store rates starting at $5.60/1,000. The live Store price for your account applies. No matches means no event charge.

Click **Start** and open **Output → Ranked opportunities** or the default dataset. Check `buyerAgency` and `deadlineOrExpiryDate` against `sourceUrl`. A US expiry is a lead, not a confirmed tender. If no rows appear, check **Filter audit** for warnings and try removing `keywords`.

### Schema example — selected output fields

These are field types only. The date means contract expiry for US awards and submission deadline for UK or EU tenders.

| Field | Type |
| --- | --- |
| `title` | string |
| `buyerAgency` | string |
| `incumbentVendor` | string or null |
| `deadlineOrExpiryDate` | string or null |
| `opportunityScore` | number |
| `sourceUrl` | string |

## MCP quick start

**Official MCP Registry ID** [`io.github.wuzhu2026/govcon-recompete-procurement-mcp`](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.wuzhu2026/govcon-recompete-procurement-mcp)

The Apify **Streamable HTTP** endpoint requires `Authorization: Bearer <token>`. Anonymous calls are not supported. OAuth clients supply the token after sign-in. Never put tokens in the URL.

After setup, call `tools/list` to find `wuzhu--govcon-recompete-procurement-mcp`, then run it with the Quick Try JSON above.

## Quick Setup (Claude Desktop / Cursor / Windsurf / Claude Code)

Choose one client. For token-based setup, replace `<YOUR_APIFY_TOKEN>` with your [Apify API token](https://console.apify.com/settings/integrations) locally. Keep credentials out of version control. If you already have `mcpServers`, merge only the new entry.

### Claude Desktop

For token access, install Node.js with `npx`. Open **Settings → Developer → Edit Config**, add this to `claude_desktop_config.json` and fully restart Claude Desktop. The local `mcp-remote` bridge connects to Apify over Streamable HTTP.

```json
{
  "mcpServers": {
    "govcon-recompete-procurement": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp",
        "--transport", "http-only",
        "--header", "Authorization:${AUTH_HEADER}"
      ],
      "env": { "AUTH_HEADER": "Bearer <YOUR_APIFY_TOKEN>" }
    }
  }
}
```

Alternatively, for OAuth, in **Settings → Connectors**, add a custom connector named `govcon-recompete-procurement`. Paste this URL and sign in with Apify via OAuth.

```text
https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp
```

### Cursor (native remote HTTP)

Save in `~/.cursor/mcp.json` and enable the server in Cursor.

```json
{
  "mcpServers": {
    "govcon-recompete-procurement": {
      "url": "https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp",
      "headers": { "Authorization": "Bearer <YOUR_APIFY_TOKEN>" }
    }
  }
}
```

### Windsurf

Save in `~/.codeium/windsurf/mcp_config.json` and refresh Cascade’s MCP servers.

```json
{
  "mcpServers": {
    "govcon-recompete-procurement": {
      "serverUrl": "https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp",
      "headers": { "Authorization": "Bearer <YOUR_APIFY_TOKEN>" }
    }
  }
}
```

### Claude Code

Run from your project directory, then check the connection with `/mcp` in Claude Code.

```sh
claude mcp add --transport http govcon-recompete-procurement "https://mcp.apify.com/?actors=wuzhu/govcon-recompete-procurement-mcp" --header "Authorization: Bearer <YOUR_APIFY_TOKEN>"
```

## Example search — up to 12 opportunities

Ask “Find software contracts expiring in the US in 60–270 days and recent UK and EU software tenders. Show the buyer, incumbent, key date and official link.”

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

Each final dataset row triggers one `procurement-opportunity` event at the base rate of **$0.008**. Twelve rows cost $0.096 in result events. Filtered records, duplicates and empty runs trigger zero additional events.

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
