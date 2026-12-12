// Implements ActiveBreakPort with TypeORM
import { In, Repository } from "typeorm";
import { ActiveBreak as BreakDomain } from "../../domain/ActiveBreak.js";
import { ActiveBreakPort, CatalogFilters } from "../../domain/ActiveBreakPort.js";
import { ActiveBreak as BreakEntity } from "../entities/ActiveBreak.js";
import { BreakVideo as VideoEntity } from "../entities/BreakVideo.js";
import { AppDataSource } from "../config/database.js";

export class ActiveBreakAdapter implements ActiveBreakPort {
    private repository: Repository<BreakEntity>;
    private videoRepository: Repository<VideoEntity>;

    constructor() {
        this.repository = AppDataSource.getRepository(BreakEntity);
        this.videoRepository = AppDataSource.getRepository(VideoEntity);
    }

    private toDomain(entity: BreakEntity, withVideo: Set<number>): BreakDomain {
        return {
            id: entity.id,
            name: entity.name,
            durationMinutes: entity.duration_minutes,
            intensity: entity.intensity,
            categoryId: entity.category_id,
            active: entity.active,
            hasVideo: withVideo.has(entity.id),
            ...(entity.description !== null && { description: entity.description }),
        };
    }

    // Ids (of the given breaks) that have an active video, in a single query
    private async breaksWithVideo(entities: BreakEntity[]): Promise<Set<number>> {
        if (entities.length === 0) return new Set();
        const videos = await this.videoRepository.find({
            select: { break_id: true },
            where: { break_id: In(entities.map(e => e.id)), active: true },
        });
        return new Set(videos.map(v => v.break_id));
    }

    private async toDomainList(entities: BreakEntity[]): Promise<BreakDomain[]> {
        const withVideo = await this.breaksWithVideo(entities);
        return entities.map(e => this.toDomain(e, withVideo));
    }

    private toEntity(activeBreak: Omit<BreakDomain, "id" | "hasVideo">): BreakEntity {
        const entity = new BreakEntity();
        entity.name = activeBreak.name;
        entity.description = activeBreak.description ?? null;
        entity.duration_minutes = activeBreak.durationMinutes;
        entity.intensity = activeBreak.intensity;
        entity.category_id = activeBreak.categoryId;
        entity.active = activeBreak.active;
        return entity;
    }

    async createBreak(activeBreak: Omit<BreakDomain, "id" | "hasVideo">): Promise<number> {
        const saved = await this.repository.save(this.toEntity(activeBreak));
        return saved.id;
    }

    async updateBreak(id: number, activeBreak: Partial<BreakDomain>): Promise<boolean> {
        const existing = await this.repository.findOne({ where: { id } });
        if (!existing) return false;

        Object.assign(existing, {
            name: activeBreak.name ?? existing.name,
            description: activeBreak.description ?? existing.description,
            duration_minutes: activeBreak.durationMinutes ?? existing.duration_minutes,
            intensity: activeBreak.intensity ?? existing.intensity,
            category_id: activeBreak.categoryId ?? existing.category_id,
            active: activeBreak.active ?? existing.active,
        });
        await this.repository.save(existing);
        return true;
    }

    async deleteBreak(id: number): Promise<boolean> {
        const existing = await this.repository.findOne({ where: { id } });
        if (!existing) return false;

        // Logical delete
        existing.active = false;
        await this.repository.save(existing);
        return true;
    }

    async getBreakById(id: number): Promise<BreakDomain | null> {
        const activeBreak = await this.repository.findOne({ where: { id } });
        return activeBreak ? (await this.toDomainList([activeBreak]))[0] ?? null : null;
    }

    async getAllBreaks(): Promise<BreakDomain[]> {
        const breaks = await this.repository.find({ order: { id: "ASC" } });
        return this.toDomainList(breaks);
    }

    async getActiveBreaks(filters: CatalogFilters = {}): Promise<BreakDomain[]> {
        const query = this.repository
            .createQueryBuilder("b")
            .where("b.active = true")
            .orderBy("b.id", "ASC");

        if (filters.categoryId !== undefined) {
            query.andWhere("b.category_id = :categoryId", { categoryId: filters.categoryId });
        }
        if (filters.intensity !== undefined) {
            query.andWhere("b.intensity = :intensity", { intensity: filters.intensity });
        }
        if (filters.maxDuration !== undefined) {
            query.andWhere("b.duration_minutes <= :maxDuration", { maxDuration: filters.maxDuration });
        }

        const breaks = await query.getMany();
        return this.toDomainList(breaks);
    }

    async countActiveByCategory(categoryId: number): Promise<number> {
        return this.repository.count({ where: { category_id: categoryId, active: true } });
    }
}
