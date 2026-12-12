import { Repository } from "typeorm";
import { BreakVideo as VideoDomain } from "../../domain/BreakVideo.js";
import { BreakVideoPort } from "../../domain/BreakVideoPort.js";
import { BreakVideo as VideoEntity } from "../entities/BreakVideo.js";
import { AppDataSource } from "../config/database.js";

// Implements BreakVideoPort with TypeORM
export class BreakVideoAdapter implements BreakVideoPort {
    private repository: Repository<VideoEntity>;

    constructor() {
        this.repository = AppDataSource.getRepository(VideoEntity);
    }

    private toDomain(entity: VideoEntity): VideoDomain {
        return {
            id: entity.id,
            breakId: entity.break_id,
            objectKey: entity.object_key,
            mimeType: entity.mime_type,
            sizeBytes: entity.size_bytes,
            active: entity.active,
            uploadedAt: entity.created_at,
        };
    }

    async replaceActiveVideo(video: Omit<VideoDomain, "id" | "active" | "uploadedAt">): Promise<{ id: number; replaced: VideoDomain | null }> {
        // Both steps in one transaction: the break never ends up with two active videos or without the previous one
        return AppDataSource.transaction(async manager => {
            const repository = manager.getRepository(VideoEntity);
            const current = await repository.findOne({ where: { break_id: video.breakId, active: true } });
            if (current) {
                current.active = false;
                await repository.save(current);
            }
            const entity = new VideoEntity();
            entity.break_id = video.breakId;
            entity.object_key = video.objectKey;
            entity.mime_type = video.mimeType;
            entity.size_bytes = video.sizeBytes;
            entity.active = true;
            const saved = await repository.save(entity);
            return { id: saved.id, replaced: current ? this.toDomain(current) : null };
        });
    }

    async getVideoById(id: number): Promise<VideoDomain | null> {
        const video = await this.repository.findOne({ where: { id } });
        return video ? this.toDomain(video) : null;
    }

    async getActiveVideoByBreakId(breakId: number): Promise<VideoDomain | null> {
        const video = await this.repository.findOne({ where: { break_id: breakId, active: true } });
        return video ? this.toDomain(video) : null;
    }

    async deactivateVideo(id: number): Promise<boolean> {
        const existing = await this.repository.findOne({ where: { id } });
        if (!existing) return false;
        // Logical delete
        existing.active = false;
        await this.repository.save(existing);
        return true;
    }
}
