import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { findModelById } from "@/lib/pricing/models";

export const APP_DAILY_SPEND_CAP_USD = 2.0;
export const MAX_REQUESTS_PER_10_MIN = 5;
export const MAX_REQUESTS_PER_DAY = 20;
export const ESTIMATED_MAX_INPUT_TOKENS = 2_500;
export const MAX_OUTPUT_TOKENS = 800;
export const MAX_PROVIDER_ATTEMPTS = 2;

const TOKENS_PER_MILLION = 1_000_000;

export type BudgetDenialReason =
  | "rate_limit_10m"
  | "rate_limit_day"
  | "spend_cap_reached"
  | "storage_unavailable";

export interface ReserveSlotResult {
  allowed: boolean;
  reason?: BudgetDenialReason;
}

export interface IntakeBudgetStore {
  reserveSlot(params: {
    ipHash: string;
    tenMinuteBucket: string;
    dayKey: string;
    reserveUsd: number;
  }): Promise<ReserveSlotResult>;
  reconcileSpend(params: {
    dayKey: string;
    reservedUsd: number;
    actualUsd: number;
  }): Promise<void>;
}

export function hashIpAddress(rawIp: string, salt: string): string {
  return createHash("sha256")
    .update(`${salt}:${rawIp.trim() || "unknown"}`)
    .digest("hex");
}

export function getTimeBuckets(now: Date = new Date()): {
  dayKey: string;
  tenMinuteBucket: string;
} {
  const dayKey = now.toISOString().slice(0, 10);
  const tenMinuteIndex = Math.floor(now.getTime() / (10 * 60 * 1_000));
  return {
    dayKey,
    tenMinuteBucket: `${dayKey}-${tenMinuteIndex}`,
  };
}

export function calculateGeminiIntakeCost(
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = findModelById("gemini-3.5-flash-lite", "google");
  if (!pricing) {
    throw new Error("Missing gemini-3.5-flash-lite pricing entry");
  }
  const safeInput = Math.max(0, inputTokens);
  const safeOutput = Math.max(0, outputTokens);
  return (
    (safeInput / TOKENS_PER_MILLION) * pricing.inputPer1M +
    (safeOutput / TOKENS_PER_MILLION) * pricing.outputPer1M
  );
}

export function estimateMaxIntakeReservationUsd(): number {
  const singleCallMax = calculateGeminiIntakeCost(
    ESTIMATED_MAX_INPUT_TOKENS,
    MAX_OUTPUT_TOKENS,
  );
  return singleCallMax * MAX_PROVIDER_ATTEMPTS;
}

interface ReserveRpcRow {
  allowed: boolean;
  reason: string;
}

export function createSupabaseBudgetStore(): IntakeBudgetStore | null {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return {
    async reserveSlot({ ipHash, tenMinuteBucket, dayKey, reserveUsd }) {
      const { data, error } = await client.rpc("reserve_intake_slot", {
        p_ip_hash: ipHash,
        p_min_bucket: tenMinuteBucket,
        p_day_key: dayKey,
        p_reserve_usd: reserveUsd,
        p_cap_usd: APP_DAILY_SPEND_CAP_USD,
        p_max_10m: MAX_REQUESTS_PER_10_MIN,
        p_max_day: MAX_REQUESTS_PER_DAY,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, reason: "storage_unavailable" };
      }

      const row = data[0] as ReserveRpcRow;
      if (!row.allowed) {
        const mapped: BudgetDenialReason =
          row.reason === "spend_cap_reached" ||
          row.reason === "rate_limit_10m" ||
          row.reason === "rate_limit_day"
            ? row.reason
            : "storage_unavailable";
        return { allowed: false, reason: mapped };
      }

      return { allowed: true };
    },

    async reconcileSpend({ dayKey, reservedUsd, actualUsd }) {
      await client.rpc("reconcile_intake_spend", {
        p_day_key: dayKey,
        p_reserved_usd: reservedUsd,
        p_actual_usd: actualUsd,
      });
    },
  };
}
