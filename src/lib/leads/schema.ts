import { z } from "zod";
import {
  MAX_COMPANY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_LEAD_BODY_BYTES,
  MAX_ROLE_LENGTH,
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type SpendBand,
} from "@/lib/leads/constants";
import { isValidReportId } from "@/lib/reports/reportId";

export {
  MAX_COMPANY_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_LEAD_BODY_BYTES,
  MAX_ROLE_LENGTH,
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type SpendBand,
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
