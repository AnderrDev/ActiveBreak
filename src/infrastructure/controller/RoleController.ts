import { Request, Response } from "express";
import { RoleApplication } from "../../application/RoleApplication.js";
import { loadRole, loadRoleUpdate } from "../util/role-validation.js";
import { parseId } from "../util/id-validation.js";
import { created, fail, ok } from "../web/response.js";

// Responses use the standard format (web/response.ts).
// Thrown errors are translated by the global middleware (web/errorMiddleware.ts).
export class RoleController {
    private app: RoleApplication;

    constructor(application: RoleApplication) {
        this.app = application;
    }

    async createRole(req: Request, res: Response): Promise<Response> {
        const data = loadRole(req.body);
        const id = await this.app.createRole(data);
        return created(res, await this.app.getRoleById(id), "Rol creado exitosamente");
    }

    async getRoleById(req: Request, res: Response): Promise<Response> {
        const id = parseId(req.params.id);
        if (Number.isNaN(id)) return fail(res, 400, "ID inválido");

        const role = await this.app.getRoleById(id);
        if (!role) return fail(res, 404, "Rol no encontrado");

        return ok(res, role, "Rol encontrado");
    }

    async getAllRoles(req: Request, res: Response): Promise<Response> {
        return ok(res, await this.app.getAllRoles(), "Listado de roles");
    }

    async getActiveRoles(req: Request, res: Response): Promise<Response> {
        return ok(res, await this.app.getActiveRoles(), "Listado de roles activos");
    }

    async updateRole(req: Request, res: Response): Promise<Response> {
        const id = parseId(req.params.id);
        if (Number.isNaN(id)) return fail(res, 400, "ID inválido");

        const data = loadRoleUpdate(req.body);
        const updated = await this.app.updateRole(id, data);
        if (!updated) return fail(res, 404, "Rol no encontrado");

        return ok(res, await this.app.getRoleById(id), "Rol actualizado correctamente");
    }

    async deleteRole(req: Request, res: Response): Promise<Response> {
        const id = parseId(req.params.id);
        if (Number.isNaN(id)) return fail(res, 400, "ID inválido");

        const deleted = await this.app.deleteRole(id);
        if (!deleted) return fail(res, 404, "Rol no encontrado");

        return ok(res, null, "Rol eliminado correctamente");
    }
}
