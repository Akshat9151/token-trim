import { createHash } from "node:crypto";
import type { SpendBand } from "@/lib/leads/schema";
import { createSupabaseAdminClient } from "@/lib/reports/reportStore";
import type { WorkloadReport } from "@/lib/types";

export const MAX_LEAD_IP_PER_10_MIN = 5;
export const MAX_LEAD_IP_PER_DAY = 20;
export const MAX_LEAD_EMAIL_PER_DAY = 3;
export const MAX_GLOBAL_EMAILS_PER_DAY = 50;

export type LeadRateLimitReason =
  | "rate_limit_ip"
  | "rate_limit_email"
  | "storage_unavailable";

export interface LeadRateLimitResult {
  allowed: boolean;
  reason?: LeadRateLimitReason;
}

export type InsertLeadOutcome =
  | { status: "created"; leadId: string }
  | { status: "duplicate" }
  | { status: "error" };

export interface LeadStore {
  checkRateLimit(params: {
    ipHash: string;
    emailHash: string;
    tenMinuteBucket: string;
    dayKey: string;
  }): Promise<LeadRateLimitResult>;
  getReportSummary(reportId: string): Promise<WorkloadReport | null>;
  insertLeadIfNew(params: {
    reportId: string;
    email: string;
    company: string | null;
    role: string | null;
    spendBand: SpendBand | null;
    wantsCall: boolean;
    priceAlertOptIn: boolean;
  }): Promise<InsertLeadOutcome>;
  reserveGlobalEmailSlot(dayKey: string): Promise<boolean>;
  releaseGlobalEmailSlot(dayKey: string): Promise<void>;
  markLeadEmailSent(leadId: string): Promise<void>;
}

export function hashEmailAddress(email: string, salt: string): string {
  return createHash("sha256")
    .update(`${salt}:${email.trim().toLowerCase()}`)
    .digest("hex");
}

interface LimitRpcRow {
  allowed: boolean;
  reason?: string;
}

export function createSupabaseLeadStore(): LeadStore | null {
  const client = createSupabaseAdminClient();
  if (!client) {
    return null;
  }

  return {
    async checkRateLimit({ ipHash, emailHash, tenMinuteBucket, dayKey }) {
      const { data, error } = await client.rpc("check_lead_rate_limit", {
        p_ip_hash: ipHash,
        p_email_hash: emailHash,
        p_min_bucket: tenMinuteBucket,
        p_day_key: dayKey,
        p_max_ip_10m: MAX_LEAD_IP_PER_10_MIN,
        p_max_ip_day: MAX_LEAD_IP_PER_DAY,
        p_max_email_day: MAX_LEAD_EMAIL_PER_DAY,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, reason: "storage_unavailable" };
      }

      const row = data[0] as LimitRpcRow;
      if (!row.allowed) {
        const mapped: LeadRateLimitReason =
          row.reason === "rate_limit_email"
            ? "rate_limit_email"
            : row.reason === "rate_limit_ip"
              ? "rate_limit_ip"
              : "storage_unavailable";
        return { allowed: false, reason: mapped };
      }

      return { allowed: true };
    },

    async getReportSummary(reportId) {
      const { data, error } = await client
        .from("reports")
        .select("result")
        .eq("id", reportId)
        .maybeSingle();

      if (error || !data || typeof data.result !== "object" || !data.result) {
        return null;
      }

      return data.result as WorkloadReport;
    },

    async insertLeadIfNew({
      reportId,
      email,
      company,
      role,
      spendBand,
      wantsCall,
      priceAlertOptIn,
    }) {
      const { data, error } = await client
        .from("leads")
        .insert({
          report_id: reportId,
          email,
          company,
          role,
          spend_band: spendBand,
          wants_call: wantsCall,
          price_alert_opt_in: priceAlertOptIn,
        })
        .select("id")
        .single();

      if (error) {
        if (error.code === "23505") {
          return { status: "duplicate" };
        }
        return { status: "error" };
      }

      return {
        status: "created",
        leadId: String(data.id),
      };
    },

    async reserveGlobalEmailSlot(dayKey) {
      const { data, error } = await client.rpc("reserve_daily_email_slot", {
        p_day_key: dayKey,
        p_max_per_day: MAX_GLOBAL_EMAILS_PER_DAY,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return false;
      }

      const row = data[0] as LimitRpcRow;
      return Boolean(row.allowed);
    },

    async releaseGlobalEmailSlot(dayKey) {
      await client.rpc("release_daily_email_slot", {
        p_day_key: dayKey,
      });
    },

    async markLeadEmailSent(leadId) {
      await client
        .from("leads")
        .update({
          email_sent: true,
          email_sent_at: new Date().toISOString(),
        })
        .eq("id", leadId);
    },
  };
}
