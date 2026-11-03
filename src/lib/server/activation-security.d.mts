export function createActivationToken(): string;
export function isActivationToken(value: unknown): value is string;
export function hashActivationToken(token: string): string;
export function clientIpFromHeaders(headers: Pick<Headers, "get">): string;
export function rateLimitFingerprint(ipAddress: string, pepper: string): string;
export function safeUsernameBase(value: unknown): string;
