// Mounts the reference license server inside the Vite dev server, so the web
// preview can exercise real activation without a second process or CORS.
// Production builds never include this: the desktop app talks to the deployed
// license API (VITE_LICENSE_API_URL) instead.
import { API_PREFIX, createLicenseServer } from "./license-server.mjs";

export function licenseDevServer({ root = ".license-dev" } = {}) {
  return {
    name: "softbit-license-dev-server",
    apply: "serve",
    configureServer(server) {
      const license = createLicenseServer({ root, log: (m) => server.config.logger.warn(m) });
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith(API_PREFIX)) return next();
        license.handler(req, res, next);
      });
    },
  };
}
