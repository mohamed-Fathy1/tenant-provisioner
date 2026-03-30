import type { TenantConfig } from "../types/tenant.js";

export function generateAppJson(tenant: TenantConfig): string {
  const config = {
    android: {
      package: tenant.bundleIdentifier,
    },
    extra: {
      eas: {
        projectId: "REPLACE_AFTER_EAS_INIT",
      },
    },
    ios: {
      bundleIdentifier: tenant.bundleIdentifier,
    },
  };

  return JSON.stringify(config, null, 2);
}
