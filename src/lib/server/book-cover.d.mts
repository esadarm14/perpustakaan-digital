export type CoverImageType = "image/jpeg" | "image/png" | "image/webp";
export declare const COVER_BUCKET: string;
export declare const MAX_COVER_BYTES: number;
export declare function detectImageType(bytes: Uint8Array | null | undefined): CoverImageType | null;
export declare function extensionFor(type: string): string;
export declare function isAllowedCoverSource(raw: unknown): boolean;
export declare function coverObjectPath(schoolId: string, bookId: string, type: string, now?: number): string;
export declare function coverPathFromPublicUrl(publicUrl: unknown, schoolId: string): string | null;
