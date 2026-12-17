declare module "*license-server.mjs" {
  export const API_PREFIX: string;

  export interface LicenseServerOptions {
    root?: string;
    leaseDays?: number;
    adminToken?: string;
    seed?: boolean;
    log?: (message: string) => void;
  }

  export function createLicenseServer(options?: LicenseServerOptions): {
    handler: (req: unknown, res: unknown, next?: () => void) => Promise<void>;
    listen: (port?: number, host?: string) => Promise<{ server: unknown; port: number }>;
  };
}
