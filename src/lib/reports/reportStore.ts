import { createClient } from "@supabase/supabase-js";
import { MODEL_PRICING } from "@/lib/pricing/models";
import type { PublicReportView, StoredReportRecord } from "@/lib/reports/publicView";
import { buildPublicReportView } from "@/lib/reports/publicView";
import { isValidReportId } from "@/lib/reports/reportId";
import type { WorkloadLine, WorkloadReport } from "@/lib/types";

export const MAX_REPORTS_PER_10_MIN = 15;
export const MAX_REPORTS_PER_DAY = 60;

export type ReportRateLimitReason =
  | "rate_limit_10m"
  | "rate_limit_day"
  | "storage_unavailable";

export interface ReportRateLimitResult {
  allowed: boolean;
  reason?: ReportRateLimitReason;
}

export interface ReportStore {
  checkRateLimit(params: {
    ipHash: string;
    tenMinuteBucket: string;
    dayKey: string;
  }): Promise<ReportRateLimitResult>;
  insertReport(params: {
    id: string;
    workload: readonly WorkloadLine[];
    result: WorkloadReport;
    pricingCheckedOn: string;
  }): Promise<{ ok: true } | { ok: false; reason: "duplicate_id" | "storage_error" }>;
  getReportById(id: string): Promise<PublicReportView | null>;
}

/**
 * Summarizes the distinct pricing check dates across the catalog so stored reports
 * remain explainable if provider prices are updated later.
 */
export function getCatalogPricingCheckedOnSummary(): string {
  const uniqueDates = Array.from(
    new Set(MODEL_PRICING.map((entry) => entry.checkedOn)),
  ).sort();
  if (uniqueDates.length === 0) {
    return "unknown";
  }
  if (uniqueDates.length === 1) {
    return uniqueDates[0];
  }
  return `${uniqueDates[0]} to ${uniqueDates[uniqueDates.length - 1]}`;
}

export function createSupabaseAdminClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

interface RateLimitRpcRow {
  allowed: boolean;
  reason: string;
}

export function createSupabaseReportStore(): ReportStore | null {
  const client = createSupabaseAdminClient();
  if (!client) {
    return null;
  }

  return {
    async checkRateLimit({ ipHash, tenMinuteBucket, dayKey }) {
      const { data, error } = await client.rpc("check_report_rate_limit", {
        p_ip_hash: ipHash,
        p_min_bucket: tenMinuteBucket,
        p_day_key: dayKey,
        p_max_10m: MAX_REPORTS_PER_10_MIN,
        p_max_day: MAX_REPORTS_PER_DAY,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, reason: "storage_unavailable" };
      }

      const row = data[0] as RateLimitRpcRow;
      if (!row.allowed) {
        const mapped: ReportRateLimitReason =
          row.reason === "rate_limit_10m" || row.reason === "rate_limit_day"
            ? row.reason
            : "storage_unavailable";
        return { allowed: false, reason: mapped };
      }

      return { allowed: true };
    },

    async insertReport({ id, workload, result, pricingCheckedOn }) {
      const { error } = await client.from("reports").insert({
        id,
        workload,
        result,
        pricing_checked_on: pricingCheckedOn,
      });

      if (error) {
        if (error.code === "23505") {
          return { ok: false, reason: "duplicate_id" };
        }
        return { ok: false, reason: "storage_error" };
      }

      return { ok: true };
    },

    async getReportById(id) {
      if (!isValidReportId(id)) {
        return null;
      }

      const { data, error } = await client
        .from("reports")
        .select("id, created_at, workload, result, pricing_checked_on")
        .eq("id", id)
        .maybeSingle();

      if (error || !data) {
        return null;
      }

      return buildPublicReportView(data as StoredReportRecord);
    },
  };
}
