import { Router } from "express";
import { RoleAdapter } from "../adapter/RoleAdapter.js";
import { UserAdapter } from "../adapter/UserAdapter.js";
import { RoleApplication } from "../../application/RoleApplication.js";
import { RoleController } from "../controller/RoleController.js";
import { authenticateToken, authorizeRoles } from "../web/authMiddleware.js";

const router = Router();

const controller = new RoleController(new RoleApplication(new RoleAdapter(), new UserAdapter()));

// Roles are managed only by admins
const adminOnly = [authenticateToken, authorizeRoles("admin")];

router.post("/roles", ...adminOnly, async (req, res) => { await controller.createRole(req, res); });
router.get("/roles", ...adminOnly, async (req, res) => { await controller.getAllRoles(req, res); });
router.get("/roles/active", ...adminOnly, async (req, res) => { await controller.getActiveRoles(req, res); });
router.get("/roles/:id", ...adminOnly, async (req, res) => { await controller.getRoleById(req, res); });
router.put("/roles/:id", ...adminOnly, async (req, res) => { await controller.updateRole(req, res); });
router.delete("/roles/:id", ...adminOnly, async (req, res) => { await controller.deleteRole(req, res); });

export default router;
