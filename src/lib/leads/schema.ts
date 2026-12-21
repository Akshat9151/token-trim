import { z } from "zod";
import { isValidReportId } from "@/lib/reports/reportId";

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

const OptionalShortString = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

export const LeadRequestSchema = z.object({
  reportId: z
    .string()
    .trim()
    .refine(isValidReportId, "Invalid report identifier."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Please enter a valid work or personal email.")
    .max(MAX_EMAIL_LENGTH, `Email must be ${MAX_EMAIL_LENGTH} characters or fewer.`)
    .email("Please enter a valid email address."),
  company: OptionalShortString(MAX_COMPANY_LENGTH, "Company name"),
  role: OptionalShortString(MAX_ROLE_LENGTH, "Role"),
  spendBand: z.enum(SPEND_BANDS).nullable().optional().default(null),
  wantsCall: z.boolean().optional().default(false),
  priceAlertOptIn: z.boolean().optional().default(false),
  companyWebsite: z.string().max(200).optional().default(""),
});

export type LeadRequest = z.infer<typeof LeadRequestSchema>;
