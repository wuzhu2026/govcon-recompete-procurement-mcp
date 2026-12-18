export const sources = ['us_recompete', 'uk_contracts_finder', 'eu_ted'] as const;
export type SourceName = (typeof sources)[number];
export type OpportunityType = 'recompete_expiring_contract' | 'active_public_tender';
export interface ActorInput {
  sources?: SourceName[];
  keywords?: string[];
  daysBack?: number;
  recompeteMinDaysOut?: number;
  recompeteMaxDaysOut?: number;
  minValueUsd?: number;
  countries?: string[];
  cpvOrNaicsPrefix?: string[];
  maxResultsPerSource?: number;
  maxTotalResults?: number;
  minOpportunityScore?: number;
}
export interface ProcurementOpportunity {
  id: string;
  source: SourceName;
  opportunityType: OpportunityType;
  jurisdiction: 'US' | 'UK' | 'EU';
  countryCode: string;
  title: string;
  description: string;
  buyerAgency: string;
  incumbentVendor: string | null;
  classificationCodes: string[];
  publishedDate: string | null;
  deadlineOrExpiryDate: string | null;
  daysUntilDeadlineOrExpiry: number | null;
  valueAmount: number | null;
  valueCurrency: string | null;
  estimatedValueUsd: number | null;
  sourceUrl: string;
  opportunityScore: number;
  opportunityTier: 'high' | 'medium' | 'standard';
  scoreReasons: string[];
  rawReference: { awardId?: string; ocid?: string; publicationNumber?: string; generatedInternalId?: string };
}
export type Candidate = Omit<
  ProcurementOpportunity,
  'opportunityScore' | 'opportunityTier' | 'scoreReasons' | 'estimatedValueUsd' | 'daysUntilDeadlineOrExpiry'
>;
export type Options = Required<ActorInput>;
export type Adapter = (options: Options, today: string) => Promise<Candidate[]>;
