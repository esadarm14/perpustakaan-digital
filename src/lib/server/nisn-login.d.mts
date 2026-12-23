import type { createHmac as CreateHmac } from "node:crypto";

export declare const DEFAULT_STUDENT_PASSWORD: string;
export declare function normalizeNisn(raw: unknown): string;
export declare function isValidNisn(nisn: unknown): boolean;
export declare function studentLoginEmail(profileId: string): string;
export declare function loginRateLimitFingerprint(ipAddress: string, pepper: string, createHmac: typeof CreateHmac): string;
