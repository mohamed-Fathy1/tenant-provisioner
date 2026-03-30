import type { AmplifyOutputs } from "../types/tenant.js";

export function generateEnumsConfig(outputs: AmplifyOutputs): string {
  return `import { CONFIG } from "@my-app/menu";

export enum LocalStorageKeys {
  ACCOUNT = "ACCOUNT",
  CART = "CART",
  ORDER_TYPE = "ORDER_TYPE",
  ZONES = "ZONES",
}

export const s3Link = CONFIG.s3;

export enum lambdaLinks {
  callCenterOpertions = ${JSON.stringify(outputs.callCenterLambdaUrl)},
}

export enum SecureStoreKeys {}

export enum AuthType {
  LOGIN = "login",
  SIGN_UP = "signup",
}

export enum LambdaFunctions {
  DRV_USER_OPERATIONS = ${JSON.stringify(outputs.userLambdaName)},
  DRV_CALL_CENTER_OPERATIONS = ${JSON.stringify(outputs.callCenterLambdaName)},
  MOST_ORDERED_ITEMI_OPERATIONS = "mostOrderedItemOperations",
  callCenterOperations = "callCenterOperations",
  PAYMENT_LINK = "paymentOperations",
}

export enum callCenterOperationsIds {
  FETCH_PARENT_CONCEPTS = 1,
  FETCH_CATEGORIES = 2,
  GET_USER_ORDERS = 6,
  CREATE_ORDER = 4,
  GET_ORDER = 32,
  UPDATE_ORDER_STATUSToCancel = 40,
  FETCH_MOST_ORDERED_ITEMS = 11,
  CREATE_UPDATE_MOST_ORDERED_ITEM = 10,
  CREATE_REVIEW = 10,
  FETCH_LOYALTY_ITEMS = 7,
  UPDATE_ORDER_STATUS = 11,
  LOYALTY_TRANSACTIONS = 14,
  LOYALTY_CARDS = 15,
  CREATE_COMPLAINT = 45,
  pushToken = 8,
  FETCH_ZONES = 19,
  FETCH_CONCEPTS = 22,
  FETCH_CONCEPTS_SAFE = 27,
  VALIDATE_PROMO_CODE = 8,
  APPLY_PROMO_CODE = 9,
}

export enum callCenterOperationsGarnellIds {
  GarnelldeleteCart = 26,
  GarnellupdateCart = 25,
  GarnellcreateCart = 24,
  GarnellgetCartByUserID = 23,
}

export enum OrderType {
  PICK_UP = "pick-up",
  DELIVERY = "delivery",
  DRIVE_THRU = "drive-thru",
}

export enum Tender {
  CASH = "Cash",
  VISA = "Debit/Credit Card",
}

export enum cartItemType {
  MENU_ITEM = "menuItem",
  LOYALTY_ITEM = "loyaltyItem",
}

export enum OrderStatus {
  UNPAID = "unpaid",
  PENDING = "pending",
  REVIEW = "review",
  SENT_TO_KITCHEN = "sent To Kitchen",
  READY_FOR_PICK_UP = "ready for pickup",
  OUT_FOR_DELIVER = "out for delivery",
  DELIVERED = "delivered",
  FAILED = "failed to sent to restaurant",
  CANCELLED = "cancelled",
  READY_FOR_DELIVERY = "ready for delivery",
  PICKED_UP_AND_SETTLED = "picked-up and settled",
  DELIVERED_AND_SETTLED = "delivered and settled",
}

export enum ChannelLogin {
  FACEBOOK = "Facebook",
  APPLE = "SignInWithApple",
  GOOGLE = "Google",
  PHONE_NUMBER = "SignInWithPhoneNumber",
}

export enum OrderChannel {
  CALL_CENTER = "call center",
  MOBILE_APP = "mobile app",
}

export enum complaintStatus {
  PENDING = "pending",
  RESOLVED = "resolved",
}

export const enum EndPoints {
  sendOTP = "https://sms.anyware.software/cequens-sms/",
  whatsappVerify = "https://YOUR_API_DOMAIN/auth/whatsapp-verify",
}
`;
}
