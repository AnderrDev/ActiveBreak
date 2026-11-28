// Entry point. The environment variables are imported first so they are validated before anything else
import "./infrastructure/config/environment-vars.js";
import app from "./infrastructure/web/app.js";
import { ServerBootstrap } from "./infrastructure/bootstrap/ServerBootstrap.js";
import { connectDB } from "./infrastructure/config/database.js";
import { RoleApplication } from "./application/RoleApplication.js";
import { RoleAdapter } from "./infrastructure/adapter/RoleAdapter.js";
import { UserAdapter } from "./infrastructure/adapter/UserAdapter.js";

const server = new ServerBootstrap(app);

(async () => {
    try {
        // Database first: the server does not accept requests until the connection is ready
        await connectDB();
        // The "user" and "admin" roles must exist before the first registration
        await new RoleApplication(new RoleAdapter(), new UserAdapter()).ensureSystemRoles();
        await server.initialize();
    } catch (error) {
        console.error("Error al iniciar la aplicación:", error);
        process.exit(1);
    }
})();
