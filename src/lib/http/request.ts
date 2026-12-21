export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function getIpHashSalt(): string {
  return process.env.IP_HASH_SALT ?? "token-trim-default-salt";
}

export type BoundedJsonResult =
  | { ok: true; body: unknown }
  | { ok: false; code: "body_too_large" | "invalid_json"; message: string };

/**
 * Reads the request text and rejects payloads exceeding maxBytes before calling
 * JSON.parse so spoofed or omitted Content-Length headers cannot bypass limits.
 */
export async function readJsonBodyWithMaxBytes(
  request: Request,
  maxBytes: number,
): Promise<BoundedJsonResult> {
  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      code: "invalid_json",
      message: "Could not read request body.",
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      code: "body_too_large",
      message: `Request body exceeds maximum size of ${maxBytes} bytes.`,
    };
  }

  try {
    return {
      ok: true,
      body: JSON.parse(rawText) as unknown,
    };
  } catch {
    return {
      ok: false,
      code: "invalid_json",
      message: "Request body must be valid JSON.",
    };
  }
}
