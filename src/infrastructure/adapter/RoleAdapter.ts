// Implements RolePort with TypeORM
import { Repository } from "typeorm";
import { Role as RoleDomain } from "../../domain/Role.js";
import { RolePort } from "../../domain/RolePort.js";
import { Role as RoleEntity } from "../entities/Role.js";
import { AppDataSource } from "../config/database.js";

export class RoleAdapter implements RolePort {
    private repository: Repository<RoleEntity>;

    constructor() {
        this.repository = AppDataSource.getRepository(RoleEntity);
    }

    private toDomain(entity: RoleEntity): RoleDomain {
        return {
            id: entity.id,
            name: entity.name,
            active: entity.active,
            ...(entity.description !== null && { description: entity.description }),
        };
    }

    private toEntity(role: Omit<RoleDomain, "id">): RoleEntity {
        const entity = new RoleEntity();
        entity.name = role.name;
        entity.description = role.description ?? null;
        entity.active = role.active;
        return entity;
    }

    async createRole(role: Omit<RoleDomain, "id">): Promise<number> {
        const saved = await this.repository.save(this.toEntity(role));
        return saved.id;
    }

    async updateRole(id: number, role: Partial<RoleDomain>): Promise<boolean> {
        const existing = await this.repository.findOne({ where: { id } });
        if (!existing) return false;

        Object.assign(existing, {
            name: role.name ?? existing.name,
            description: role.description ?? existing.description,
            active: role.active ?? existing.active,
        });
        await this.repository.save(existing);
        return true;
    }

    async deleteRole(id: number): Promise<boolean> {
        const existing = await this.repository.findOne({ where: { id } });
        if (!existing) return false;

        // Logical delete
        existing.active = false;
        await this.repository.save(existing);
        return true;
    }

    async getRoleById(id: number): Promise<RoleDomain | null> {
        const role = await this.repository.findOne({ where: { id } });
        return role ? this.toDomain(role) : null;
    }

    async getRoleByName(name: string): Promise<RoleDomain | null> {
        const role = await this.repository
            .createQueryBuilder("r")
            .where("LOWER(r.name) = LOWER(:name)", { name })
            .getOne();
        return role ? this.toDomain(role) : null;
    }

    async getAllRoles(): Promise<RoleDomain[]> {
        const roles = await this.repository.find({ order: { id: "ASC" } });
        return roles.map(r => this.toDomain(r));
    }

    async getActiveRoles(): Promise<RoleDomain[]> {
        const roles = await this.repository.find({ where: { active: true }, order: { id: "ASC" } });
        return roles.map(r => this.toDomain(r));
    }
}
