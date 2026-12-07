import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { VideoStoragePort } from "../../domain/VideoStoragePort.js";
import { ServiceUnavailableError } from "../../domain/errors.js";
import envs from "../config/environment-vars.js";

// Implements VideoStoragePort with an S3 client. Works with Supabase Storage (S3-compatible API),
// AWS S3 or MinIO. The bucket must be PRIVATE: the users receive signed URLs that expire.
export class S3VideoStorageAdapter implements VideoStoragePort {
    private client: S3Client | null = null;

    // Created on first use, so the API starts even if the storage is not configured
    // (only the video endpoints answer 503 in that case)
    private getClient(): { client: S3Client; bucket: string } {
        const s3 = envs.S3;
        if (!s3) {
            throw new ServiceUnavailableError("El almacenamiento de videos no está configurado en el servidor");
        }
        this.client ??= new S3Client({
            endpoint: s3.endpoint,
            region: s3.region,
            forcePathStyle: s3.forcePathStyle,
            credentials: { accessKeyId: s3.accessKeyId, secretAccessKey: s3.secretAccessKey },
        });
        return { client: this.client, bucket: s3.bucket };
    }

    async upload(objectKey: string, content: Uint8Array, mimeType: string): Promise<void> {
        const { client, bucket } = this.getClient();
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: content, ContentType: mimeType }));
    }

    async remove(objectKey: string): Promise<void> {
        const { client, bucket } = this.getClient();
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
    }

    async getSignedUrl(objectKey: string, expiresInSeconds: number): Promise<string> {
        const { client, bucket } = this.getClient();
        return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: objectKey }), { expiresIn: expiresInSeconds });
    }
}
