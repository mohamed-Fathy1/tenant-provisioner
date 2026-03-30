import type { TenantConfig, AmplifyOutputs } from "../types/tenant.js";
import { OPERATION_IDS } from "../types/tenant.js";

export function generateThemeConfig(
  tenant: TenantConfig,
  outputs: AmplifyOutputs
): string {
  const ops = Object.entries(OPERATION_IDS)
    .map(([key, value]) => `  ${key}: ${value},`)
    .join("\n");

  return `export const CONFIG = {
  branchName: ${JSON.stringify(tenant.brandName)},
  garnell: false,
  pablo: false,
  splashTypeIsVideo: ${tenant.splashTypeIsVideo},
  splashScreenPath: ${JSON.stringify(tenant.splashTypeIsVideo ? "/splash.mp4" : "/splash-icon.png")},
  logo: "/logo.png",
  title: ${JSON.stringify(tenant.appTitle)},
  lambdaFunctionsTitles: ${JSON.stringify(outputs.callCenterLambdaName)},
  lambdaUsersFunctions: ${JSON.stringify(outputs.userLambdaName)},
  s3: ${JSON.stringify(outputs.s3BucketUrl)},
  aws_user_files_s3_bucket: ${JSON.stringify(outputs.s3BucketName)},
${ops}
  // Cart operations (aliased for backward compat)
  GarnelldeleteCart: ${OPERATION_IDS.DELETE_CART},
  GarnellupdateCart: ${OPERATION_IDS.UPDATE_CART},
  GarnellcreateCart: ${OPERATION_IDS.CREATE_CART},
  GarnellgetCartByUserID: ${OPERATION_IDS.FETCH_CART},
};
`;
}
