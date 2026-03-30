import { input, confirm, select } from "@inquirer/prompts";
import type { TenantInput } from "../types/tenant.js";
import { toBundleId } from "../utils/naming.js";

/**
 * In interactive mode, prompts for missing values.
 * In non-interactive mode, applies sensible defaults.
 */
export async function collectInputs(
  defaults: Partial<TenantInput> = {},
  nonInteractive = false
): Promise<TenantInput> {
  const brandName =
    defaults.brandName ??
    (nonInteractive
      ? (() => { throw new Error("--brand-name is required in non-interactive mode"); })()
      : await input({
          message: "Brand name (e.g., Garnell, Pablo & Abdo):",
          validate: (v) => (v.trim() ? true : "Brand name is required"),
        }));

  const appTitle =
    defaults.appTitle ??
    (nonInteractive
      ? brandName
      : await input({
          message: "App title (shown in app store):",
          default: brandName,
        }));

  const primaryColor =
    defaults.primaryColor ??
    (nonInteractive
      ? "#000000"
      : await input({
          message: "Primary brand color (hex):",
          default: "#000000",
          validate: (v) =>
            /^#[0-9a-fA-F]{6}$/.test(v) ? true : "Must be a hex color like #FF5733",
        }));

  const splashTypeIsVideo =
    defaults.splashTypeIsVideo ??
    (nonInteractive
      ? false
      : await confirm({
          message: "Is the splash screen a video?",
          default: false,
        }));

  const awsRegion =
    defaults.awsRegion ??
    (nonInteractive
      ? "us-east-2"
      : await select({
          message: "AWS region:",
          choices: [
            { name: "US East (Ohio) - us-east-2", value: "us-east-2" },
            { name: "US East (N. Virginia) - us-east-1", value: "us-east-1" },
            { name: "EU West (Ireland) - eu-west-1", value: "eu-west-1" },
            { name: "Middle East (Bahrain) - me-south-1", value: "me-south-1" },
          ],
          default: "us-east-2",
        }));

  const awsProfile =
    defaults.awsProfile ??
    (nonInteractive
      ? undefined
      : (await input({
          message: "AWS CLI profile (leave empty for default):",
          default: "",
        })) || undefined);

  const webDomain =
    defaults.webDomain ??
    (nonInteractive
      ? `${brandName.toLowerCase().replace(/[^a-z0-9]/g, "")}.vercel.app`
      : await input({
          message: "Web domain (e.g., mybrand.vercel.app):",
          default: `${brandName.toLowerCase().replace(/[^a-z0-9]/g, "")}.vercel.app`,
        }));

  const bundleIdentifier =
    defaults.bundleIdentifier ??
    (nonInteractive
      ? toBundleId(brandName)
      : await input({
          message: "Mobile bundle identifier:",
          default: toBundleId(brandName),
        }));

  const appleTeamId =
    defaults.appleTeamId ??
    (nonInteractive
      ? undefined
      : (await input({
          message: "Apple Team ID (leave empty to skip iOS):",
          default: "",
        })) || undefined);

  const sourceProjectPath =
    defaults.sourceProjectPath ??
    (nonInteractive
      ? "../loyalty-and-ordering-operating-frontend"
      : await input({
          message: "Path to source project to clone from:",
          default: "../loyalty-and-ordering-operating-frontend",
        }));

  return {
    brandName,
    appTitle,
    primaryColor,
    splashTypeIsVideo,
    awsRegion,
    awsProfile,
    webDomain,
    bundleIdentifier,
    appleTeamId,
    sourceProjectPath,
  };
}
