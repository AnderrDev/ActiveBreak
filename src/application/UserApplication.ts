/*
User use cases. The business rules live in domain/User.ts (UserRules);
this service loads the data through the ports, applies the rules and persists.
Passwords are hashed with bcrypt (cost 12) here, never in the controller or adapter.
*/
import bcrypt from "bcryptjs";
import { User, UserRules } from "../domain/User.js";
import { UserPort } from "../domain/UserPort.js";
import { OrganizationRules } from "../domain/Organization.js";
import { OrganizationPort } from "../domain/OrganizationPort.js";
import { ADMIN_ROLE, RoleRules, USER_ROLE } from "../domain/Role.js";
import { RolePort } from "../domain/RolePort.js";
import { NotFoundError, UnauthorizedError } from "../domain/errors.js";
import { AuthApplication } from "./AuthApplication.js";
import { appLock } from "./KeyedLock.js";

const BCRYPT_COST = 12;

// bcrypt hash of a random value; only used to equalize login timing
const DUMMY_HASH = bcrypt.hashSync(Math.random().toString(36), BCRYPT_COST);

// Changes that may remove an admin are serialized under this key
const ADMINS_LOCK = "admins";

export class UserApplication {
    private port: UserPort;
    private organizationPort: OrganizationPort;
    private rolePort: RolePort;

    constructor(port: UserPort, organizationPort: OrganizationPort, rolePort: RolePort) {
        this.port = port;
        this.organizationPort = organizationPort;
        this.rolePort = rolePort;
    }

    async login(email: string, password: string): Promise<string> {
        const user = await this.port.getUserByEmail(email);

        // ALWAYS compare against a hash (a fake one if the user does not exist)
        // so the response time does not reveal which emails are registered
        const passwordMatches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);

        // Same message for unknown email, wrong password or inactive account
        if (!user || !passwordMatches || !user.active) {
            throw new UnauthorizedError("Credenciales inválidas");
        }

        return AuthApplication.generateToken({ id: user.id, email: user.email, role: user.role });
    }

    // Registration: the new user always receives the "user" role
    async createUser(user: Omit<User, "id" | "role" | "roleId">): Promise<number> {
        UserRules.assertEmailAvailable(await this.port.getUserByEmail(user.email));
        const role = RoleRules.ensureAssignable(await this.rolePort.getRoleByName(USER_ROLE));

        const password = await bcrypt.hash(user.password, BCRYPT_COST);
        return this.port.createUser({ ...user, password, roleId: role.id });
    }

    async getUserById(id: number): Promise<User | null> {
        return this.port.getUserById(id);
    }

    async getUserByEmail(email: string): Promise<User | null> {
        return this.port.getUserByEmail(email);
    }

    async getAllUsers(): Promise<User[]> {
        return this.port.getAllUsers();
    }

    async getActiveUsers(): Promise<User[]> {
        return this.port.getActiveUsers();
    }

    // actorId: id of the authenticated user making the change
    async updateUser(id: number, changes: Partial<User>, actorId: number): Promise<boolean> {
        return appLock.run(ADMINS_LOCK, async () => {
            const target = await this.findUser(id);

            // The new role must exist and be active
            const newRole = changes.roleId !== undefined
                ? RoleRules.ensureAssignable(await this.rolePort.getRoleById(changes.roleId))
                : undefined;

            const change = {
                losesAdminRole: newRole !== undefined && newRole.name !== ADMIN_ROLE,
                isDeactivated: changes.active === false,
            };
            if (UserRules.affectsAdmin(target, change)) {
                UserRules.assertAdminChangeAllowed(target, actorId, change, await this.port.countActiveAdmins());
            }

            if (changes.organizationId !== undefined) {
                OrganizationRules.assertAssignable(await this.organizationPort.getOrganizationById(changes.organizationId));
            }

            if (changes.email !== undefined) {
                UserRules.assertEmailAvailable(await this.port.getUserByEmail(changes.email), id);
            }

            const data = { ...changes };
            if (data.password !== undefined) {
                data.password = await bcrypt.hash(data.password, BCRYPT_COST);
            }

            return this.port.updateUser(id, data);
        });
    }

    async deleteUser(id: number, actorId: number): Promise<boolean> {
        return appLock.run(ADMINS_LOCK, async () => {
            const target = await this.findUser(id);

            const change = { losesAdminRole: false, isDeactivated: true };
            if (UserRules.affectsAdmin(target, change)) {
                UserRules.assertAdminChangeAllowed(target, actorId, change, await this.port.countActiveAdmins());
            }

            return this.port.deleteUser(id);
        });
    }

    private async findUser(id: number): Promise<User> {
        const user = await this.port.getUserById(id);
        if (!user) throw new NotFoundError("El usuario no existe");
        return user;
    }
}
