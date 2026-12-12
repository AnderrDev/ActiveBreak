import { randomUUID } from "node:crypto";
import { BreakVideo, BreakVideoRules, BreakVideoWithUrl, VIDEO_URL_TTL_SECONDS } from "../domain/BreakVideo.js";
import { BreakVideoPort } from "../domain/BreakVideoPort.js";
import { VideoStoragePort } from "../domain/VideoStoragePort.js";
import { ActiveBreakPort } from "../domain/ActiveBreakPort.js";
import { NotFoundError } from "../domain/errors.js";
import { appLock } from "./KeyedLock.js";

/*
Break video use cases. The business rules live in domain/BreakVideo.ts (BreakVideoRules).
The file goes to the object storage (VideoStoragePort) and the reference to the database (BreakVideoPort).
Each break has at most one active video: uploading a new one replaces it.
*/

export interface VideoFile {
    content: Uint8Array;
    declaredType: string; // Content-Type sent by the client
}

// Uploads of the same break are processed one at a time
const lockKey = (breakId: number) => `break-video:${breakId}`;

export class BreakVideoApplication {
    private port: BreakVideoPort;
    private storage: VideoStoragePort;
    private breakPort: ActiveBreakPort;

    constructor(port: BreakVideoPort, storage: VideoStoragePort, breakPort: ActiveBreakPort) {
        this.port = port;
        this.storage = storage;
        this.breakPort = breakPort;
    }

    // Uploads the video of a break or replaces the current one. Returns the id of the new video
    async uploadVideo(breakId: number, file: VideoFile): Promise<number> {
        await this.findBreak(breakId);
        const mimeType = BreakVideoRules.assertValidFile(file.content, file.declaredType);

        return appLock.run(lockKey(breakId), async () => {
            // The name inside the bucket is generated here, never taken from the client
            const objectKey = `breaks/${breakId}/${randomUUID()}.${BreakVideoRules.extensionFor(mimeType)}`;
            await this.storage.upload(objectKey, file.content, mimeType);

            let result: { id: number; replaced: BreakVideo | null };
            try {
                result = await this.port.replaceActiveVideo({ breakId, objectKey, mimeType, sizeBytes: file.content.length });
            } catch (error) {
                // The reference could not be saved: the uploaded file would be left orphan
                await this.storage.remove(objectKey).catch(() => undefined);
                throw error;
            }

            // The replaced video is deactivated (in the transaction) and its file deleted from the bucket.
            // Best effort: the new video is already saved, a failure here only leaves an orphan file
            if (result.replaced) {
                await this.storage.remove(result.replaced.objectKey).catch(() => undefined);
            }
            return result.id;
        });
    }

    // Active video of the break with a signed URL valid for 1 hour
    async getVideoByBreakId(breakId: number): Promise<BreakVideoWithUrl> {
        await this.findBreak(breakId);
        const video = await this.port.getActiveVideoByBreakId(breakId);
        if (!video) throw new NotFoundError("La pausa no tiene video");
        return this.withUrl(video);
    }

    // Retiring is a logical delete of the reference: the break stays in the catalog without video
    async retireVideo(breakId: number): Promise<boolean> {
        await this.findBreak(breakId);
        return appLock.run(lockKey(breakId), async () => {
            const video = await this.port.getActiveVideoByBreakId(breakId);
            if (!video) throw new NotFoundError("La pausa no tiene video");
            return this.port.deactivateVideo(video.id);
        });
    }

    private async withUrl(video: BreakVideo): Promise<BreakVideoWithUrl> {
        const url = await this.storage.getSignedUrl(video.objectKey, VIDEO_URL_TTL_SECONDS);
        const { objectKey, ...publicVideo } = video;
        return { ...publicVideo, url, expiresAt: new Date(Date.now() + VIDEO_URL_TTL_SECONDS * 1000) };
    }

    private async findBreak(breakId: number): Promise<void> {
        if (!(await this.breakPort.getBreakById(breakId))) {
            throw new NotFoundError("La pausa no existe");
        }
    }
}
