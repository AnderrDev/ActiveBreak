import { Role } from "./Role.js";

export interface RolePort {
    createRole(role: Omit<Role, "id">): Promise<number>;
    updateRole(id: number, role: Partial<Role>): Promise<boolean>;
    deleteRole(id: number): Promise<boolean>;
    getRoleById(id: number): Promise<Role | null>;

    // Case-insensitive lookup, used by the unique-name rule and to find the system roles
    getRoleByName(name: string): Promise<Role | null>;

    getAllRoles(): Promise<Role[]>;
    getActiveRoles(): Promise<Role[]>;
}
