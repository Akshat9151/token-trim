import type { WorkloadLine, WorkloadReport } from "@/lib/types";

export interface StoredReportRecord {
  id: string;
  created_at: string;
  workload: WorkloadLine[];
  result: WorkloadReport;
  pricing_checked_on: string;
}

export interface PublicReportView {
  id: string;
  createdAt: string;
  pricingCheckedOn: string;
  workload: readonly WorkloadLine[];
  result: WorkloadReport;
}

/**
 * Projects only allowlisted report fields for public rendering, stripping email,
 * company, or any accidental lead metadata even if present on an input object.
 */
export function buildPublicReportView(
  record: StoredReportRecord,
): PublicReportView {
  return {
    id: record.id,
    createdAt: record.created_at,
    pricingCheckedOn: record.pricing_checked_on,
    workload: record.workload,
    result: record.result,
  };
}
