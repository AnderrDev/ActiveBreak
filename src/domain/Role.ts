import { ConflictError, NotFoundError, ValidationError } from "./errors.js";

// User role (roles table). Each user has exactly one role
export interface Role {
    id: number;
    name: string;
    description?: string;
    active: boolean;
}

// System roles: the authorization depends on them, so they always exist
export const USER_ROLE = "user";
export const ADMIN_ROLE = "admin";
export const SYSTEM_ROLES: readonly string[] = [USER_ROLE, ADMIN_ROLE];

// ---------- Domain rules ----------
export const RoleRules = {
    isSystemRole(role: Role): boolean {
        return SYSTEM_ROLES.includes(role.name);
    },

    // The name is unique (the lookup is case-insensitive)
    assertNameAvailable(owner: Role | null, roleId?: number): void {
        if (owner && owner.id !== roleId) {
            throw new ConflictError("Ya existe un rol con ese nombre");
        }
    },

    // System roles cannot be renamed or deactivated (only their description changes)
    assertEditable(role: Role, changes: Partial<Role>): void {
        if (!RoleRules.isSystemRole(role)) return;
        const renamed = changes.name !== undefined && changes.name !== role.name;
        if (renamed || changes.active === false) {
            throw new ConflictError(`El rol '${role.name}' es del sistema: no se puede renombrar ni desactivar`);
        }
    },

    // A role with active users cannot be deactivated
    assertCanDeactivate(role: Role, activeUsers: number): void {
        if (RoleRules.isSystemRole(role)) {
            throw new ConflictError(`El rol '${role.name}' es del sistema: no se puede desactivar`);
        }
        if (activeUsers > 0) {
            throw new ConflictError(`No se puede desactivar el rol: tiene ${activeUsers} usuario(s) activo(s)`);
        }
    },

    // A user can only receive an existing and active role
    ensureAssignable(role: Role | null): Role {
        if (!role) throw new NotFoundError("El rol no existe");
        if (!role.active) throw new ValidationError("El rol está inactivo");
        return role;
    },
};
