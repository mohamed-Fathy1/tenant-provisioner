import type { TenantConfig } from "../types/tenant.js";

export function generateEasJson(tenant: TenantConfig): string {
  const config: Record<string, unknown> = {
    cli: {
      version: ">= 3.13.3",
    },
    build: {
      development: {
        developmentClient: true,
        distribution: "internal",
      },
      preview: {
        distribution: "internal",
      },
      production: {
        env: {
          NODE_ENV: "production",
        },
        android: {
          buildType: "apk",
        },
        ios: tenant.appleTeamId
          ? {
              resourceClass: "m-medium",
              image: "macos-ventura-13.6-xcode-15.2",
            }
          : undefined,
      },
    },
    submit: {
      production: {
        ios: tenant.appleTeamId
          ? { appleTeamId: tenant.appleTeamId }
          : undefined,
      },
    },
  };

  return JSON.stringify(config, null, 2);
}
