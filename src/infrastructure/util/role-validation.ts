import joi from "joi";
import { validate } from "./validate.js";

// Role names are identifiers in English: lowercase words joined by "_" (user, admin, wellness_manager)
const NAME_PATTERN = /^[a-z]+(?:_[a-z]+)*$/;

const name = joi.string().trim().min(3).max(40).pattern(NAME_PATTERN).messages({
    "string.base": "El nombre debe ser un texto",
    "string.empty": "El nombre no puede estar vacío",
    "string.min": "El nombre debe tener entre 3 y 40 caracteres",
    "string.max": "El nombre debe tener entre 3 y 40 caracteres",
    "string.pattern.base": "El nombre solo puede tener letras minúsculas sin tildes, separadas por guion bajo (ej. wellness_manager)",
    "any.required": "El nombre es obligatorio",
});

const description = joi.string().trim().max(255).allow("").messages({
    "string.base": "La descripción debe ser un texto",
    "string.max": "La descripción debe tener máximo 255 caracteres",
});

const active = joi.boolean().messages({ "boolean.base": "active debe ser true o false" });

export type RoleData = { name: string; description?: string; active: boolean };

const createSchema = joi.object({
    name: name.required(),
    description: description.optional(),
    active: active.default(true),
}).unknown(false);

const updateSchema = joi.object({ name, description, active })
    .min(1).unknown(false).messages({ "object.min": "Debes enviar al menos un campo para actualizar" });

export const loadRole = (data: unknown) => validate<RoleData>(createSchema, data);
export const loadRoleUpdate = (data: unknown) => validate<Partial<RoleData>>(updateSchema, data);
