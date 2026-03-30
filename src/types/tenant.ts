import { z } from "zod";

export const TenantInputSchema = z.object({
  // Identity
  brandName: z.string().min(1, "Brand name is required"),
  appTitle: z.string().optional(),

  // Branding
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color (e.g., #FF5733)")
    .default("#000000"),
  splashTypeIsVideo: z.boolean().default(false),

  // AWS
  awsRegion: z.string().default("us-east-2"),
  awsProfile: z.string().optional(),

  // Domain
  webDomain: z.string().optional(),

  // Mobile
  bundleIdentifier: z.string().optional(),
  appleTeamId: z.string().optional(),

  // Source project path (to clone from)
  sourceProjectPath: z.string(),
});

export type TenantInput = z.infer<typeof TenantInputSchema>;

export interface TenantConfig extends TenantInput {
  tenantSlug: string;
  appTitle: string;
  bundleIdentifier: string;
  webDomain: string;
}

/** Outputs captured from `amplify push` — read from the generated aws-exports / amplifyconfiguration */
export interface AmplifyOutputs {
  appSyncEndpoint: string;
  appSyncApiKey: string;
  cognitoUserPoolId: string;
  cognitoUserPoolClientId: string;
  cognitoIdentityPoolId: string;
  cognitoOAuthDomain: string;
  s3BucketName: string;
  s3BucketUrl: string;
  adminQueriesEndpoint: string;
  whatsappApiEndpoint: string;
  callCenterLambdaName: string;
  userLambdaName: string;
  callCenterLambdaUrl: string;
}

export interface TenantManifest {
  tenantSlug: string;
  brandName: string;
  provisionedAt: string;
  amplifyEnvName: string;
  awsRegion: string;
  amplifyOutputs: AmplifyOutputs | null;
  configFiles: string[];
  vercelProjectUrl: string | null;
  status: "pending" | "infra-deployed" | "configs-generated" | "deployed" | "failed";
  manualSteps: string[];
}

// Operation IDs are identical across all tenants — they are
// route numbers inside the Lambda code, not tenant-specific.
export const OPERATION_IDS = {
  // User operations
  LOGIN: 1,
  SIGNUP: 2,
  GET_USER_BY_ID: 3,
  GET_USER_BY_PHONE: 4,
  UPDATE_USER: 5,
  GET_USER_ADDRESSES: 6,
  DELETED_USER: 9,
  GET_USER_BY_EMAIL: 10,
  SIGNUP_SOCIAL: 11,

  // Call center operations
  FETCH_PARENT_CONCEPTS: 1,
  FETCH_CATEGORIES: 2,
  GET_USER_ORDERS: 3,
  GET_ORDER: 4,
  CREATE_ORDER: 5,
  FETCH_LOYALTY_ITEMS: 7,
  pushToken: 8,
  VALIDATE_PROMO_CODE: 8,
  APPLY_PROMO_CODE: 9,
  CREATE_UPDATE_MOST_ORDERED_ITEM: 10,
  CREATE_REVIEW: 10,
  FETCH_MOST_ORDERED_ITEMS: 11,
  UPDATE_ORDER_STATUS: 11,
  UPDATE_ORDER_STATUSToCancel: 12,
  LOYALTY_TRANSACTIONS: 14,
  LOYALTY_CARDS: 15,
  FETCH_ZONES: 19,
  FETCH_CONCEPTS: 22,
  FETCH_CART: 23,
  CREATE_CART: 24,
  UPDATE_CART: 25,
  DELETE_CART: 26,
  FETCH_CONCEPTS_SAFE: 27,
  CREATE_COMPLAINT: 45,
} as const;
