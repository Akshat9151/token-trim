import { randomBytes } from "node:crypto";

const ID_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
export const REPORT_ID_LENGTH = 12;
const REPORT_ID_PATTERN = /^[A-Za-z0-9_-]{10,12}$/;

/**
 * Generates a short random URL-safe identifier (12 characters) for public reports.
 */
export function generateReportId(): string {
  const bytes = randomBytes(REPORT_ID_LENGTH);
  let id = "";
  for (let i = 0; i < REPORT_ID_LENGTH; i += 1) {
    id += ID_ALPHABET[bytes[i] & 63];
  }
  return id;
}

export function isValidReportId(id: string): boolean {
  return REPORT_ID_PATTERN.test(id);
}
