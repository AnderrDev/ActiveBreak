import { Request, Response } from "express";
import { BreakVideoApplication } from "../../application/BreakVideoApplication.js";
import { parseId } from "../util/id-validation.js";
import { created, fail, ok } from "../web/response.js";

// Responses use the standard format (web/response.ts).
// Thrown errors are translated by the global middleware (web/errorMiddleware.ts).
// The video arrives as the raw body of the request (Content-Type video/mp4 or video/webm).
export class BreakVideoController {
    private app: BreakVideoApplication;

    constructor(application: BreakVideoApplication) {
        this.app = application;
    }

    async uploadVideo(req: Request, res: Response): Promise<Response> {
        const breakId = parseId(req.params.breakId);
        if (Number.isNaN(breakId)) return fail(res, 400, "ID de pausa inválido");

        // express.raw leaves a Buffer in the body; without a body there is nothing to upload
        const content = req.body instanceof Uint8Array ? req.body : new Uint8Array();
        const declaredType = (req.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();

        await this.app.uploadVideo(breakId, { content, declaredType });
        return created(res, await this.app.getVideoByBreakId(breakId), "Video de la pausa guardado correctamente");
    }

    async getVideo(req: Request, res: Response): Promise<Response> {
        const breakId = parseId(req.params.breakId);
        if (Number.isNaN(breakId)) return fail(res, 400, "ID de pausa inválido");
        return ok(res, await this.app.getVideoByBreakId(breakId), "Video de la pausa");
    }

    async retireVideo(req: Request, res: Response): Promise<Response> {
        const breakId = parseId(req.params.breakId);
        if (Number.isNaN(breakId)) return fail(res, 400, "ID de pausa inválido");
        await this.app.retireVideo(breakId);
        return ok(res, null, "Video de la pausa retirado correctamente");
    }
}
