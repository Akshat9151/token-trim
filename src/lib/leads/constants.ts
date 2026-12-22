export const MAX_LEAD_BODY_BYTES = 8_192;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_COMPANY_LENGTH = 100;
export const MAX_ROLE_LENGTH = 80;

export const SPEND_BANDS = [
  "under_500",
  "500_to_2000",
  "2000_to_10000",
  "10000_plus",
  "not_sure",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_500: "Under $500 / month",
  "500_to_2000": "$500 - $2,000 / month",
  "2000_to_10000": "$2,000 - $10,000 / month",
  "10000_plus": "$10,000+ / month",
  not_sure: "Not sure / estimating",
};
