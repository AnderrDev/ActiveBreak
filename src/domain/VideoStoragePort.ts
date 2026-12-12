// Object storage for the video files (Supabase Storage through its S3-compatible API).
// Being a port, the provider can change (AWS S3, MinIO...) without touching the business rules.
export interface VideoStoragePort {
    upload(objectKey: string, content: Uint8Array, mimeType: string): Promise<void>;
    remove(objectKey: string): Promise<void>;
    // Temporary URL to read a private object
    getSignedUrl(objectKey: string, expiresInSeconds: number): Promise<string>;
}
