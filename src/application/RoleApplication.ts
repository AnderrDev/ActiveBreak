/*
Role use cases. The business rules live in domain/Role.ts (RoleRules).
*/
import { ADMIN_ROLE, Role, RoleRules, USER_ROLE } from "../domain/Role.js";
import { RolePort } from "../domain/RolePort.js";
import { UserPort } from "../domain/UserPort.js";
import { NotFoundError } from "../domain/errors.js";

// Description of each system role, used when it has to be created
const SYSTEM_ROLE_DESCRIPTIONS: Record<string, string> = {
    [USER_ROLE]: "Usuario estándar: gestiona sus recordatorios, metas e historial",
    [ADMIN_ROLE]: "Administrador: gestiona el catálogo, las organizaciones, los roles y los usuarios",
};

export class RoleApplication {
    private port: RolePort;
    private userPort: UserPort;

    constructor(port: RolePort, userPort: UserPort) {
        this.port = port;
        this.userPort = userPort;
    }

    // Creates the system roles that are missing. Runs on startup (idempotent)
    async ensureSystemRoles(): Promise<void> {
        for (const [name, description] of Object.entries(SYSTEM_ROLE_DESCRIPTIONS)) {
            if (!(await this.port.getRoleByName(name))) {
                await this.port.createRole({ name, description, active: true });
            }
        }
    }

    async createRole(role: Omit<Role, "id">): Promise<number> {
        RoleRules.assertNameAvailable(await this.port.getRoleByName(role.name));
        return this.port.createRole(role);
    }

    async getRoleById(id: number): Promise<Role | null> {
        return this.port.getRoleById(id);
    }

    async getAllRoles(): Promise<Role[]> {
        return this.port.getAllRoles();
    }

    async getActiveRoles(): Promise<Role[]> {
        return this.port.getActiveRoles();
    }

    async updateRole(id: number, changes: Partial<Role>): Promise<boolean> {
        const existing = await this.findRole(id);
        RoleRules.assertEditable(existing, changes);

        if (changes.name !== undefined) {
            RoleRules.assertNameAvailable(await this.port.getRoleByName(changes.name), id);
        }

        if (changes.active === false && existing.active) {
            RoleRules.assertCanDeactivate(existing, await this.userPort.countActiveByRole(id));
        }

        return this.port.updateRole(id, changes);
    }

    async deleteRole(id: number): Promise<boolean> {
        const existing = await this.findRole(id);
        RoleRules.assertCanDeactivate(existing, await this.userPort.countActiveByRole(id));
        return this.port.deleteRole(id);
    }

    private async findRole(id: number): Promise<Role> {
        const role = await this.port.getRoleById(id);
        if (!role) throw new NotFoundError("El rol no existe");
        return role;
    }
}
