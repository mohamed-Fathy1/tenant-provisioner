import type { TenantConfig, AmplifyOutputs } from "../types/tenant.js";

export function generateAmplifyConfig(
  tenant: TenantConfig,
  outputs: AmplifyOutputs
): string {
  const config = {
    aws_project_region: tenant.awsRegion,
    aws_cloud_logic_custom: [
      {
        name: "AdminQueries",
        endpoint: outputs.adminQueriesEndpoint,
        region: tenant.awsRegion,
      },
      ...(outputs.whatsappApiEndpoint
        ? [
            {
              name: "whatsappApi",
              endpoint: outputs.whatsappApiEndpoint,
              region: tenant.awsRegion,
            },
          ]
        : []),
    ],
    aws_appsync_graphqlEndpoint: outputs.appSyncEndpoint,
    aws_appsync_region: tenant.awsRegion,
    aws_appsync_authenticationType: "AMAZON_COGNITO_USER_POOLS",
    aws_appsync_apiKey: outputs.appSyncApiKey,
    aws_cognito_identity_pool_id: outputs.cognitoIdentityPoolId,
    aws_cognito_region: tenant.awsRegion,
    aws_user_pools_id: outputs.cognitoUserPoolId,
    aws_user_pools_web_client_id: outputs.cognitoUserPoolClientId,
    oauth: {
      domain: outputs.cognitoOAuthDomain,
      scope: [
        "phone",
        "email",
        "openid",
        "profile",
        "aws.cognito.signin.user.admin",
      ],
      redirectSignIn: `https://${tenant.webDomain}/,http://localhost:5175/,myapp://oauth/,myapp://`,
      redirectSignOut: `https://${tenant.webDomain}/,http://localhost:5175/,myapp://,myapp://signout/`,
      responseType: "code",
    },
    federationTarget: "COGNITO_USER_AND_IDENTITY_POOLS",
    aws_cognito_username_attributes: ["EMAIL", "PHONE_NUMBER"],
    aws_cognito_social_providers: ["FACEBOOK", "GOOGLE", "APPLE"],
    aws_cognito_signup_attributes: ["EMAIL"],
    aws_cognito_mfa_configuration: "OFF",
    aws_cognito_mfa_types: ["SMS"],
    aws_cognito_password_protection_settings: {
      passwordPolicyMinLength: 8,
      passwordPolicyCharacters: [],
    },
    aws_cognito_verification_mechanisms: ["PHONE_NUMBER"],
    aws_user_files_s3_bucket: outputs.s3BucketName,
    aws_user_files_s3_bucket_region: tenant.awsRegion,
  };

  return JSON.stringify(config, null, 2);
}
