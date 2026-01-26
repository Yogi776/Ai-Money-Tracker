/**
 * Payments module exports
 */

// Razorpay client
export {
  createOrder,
  createCustomer,
  createPlan,
  createSubscription,
  fetchSubscription,
  cancelSubscription,
  pauseSubscription,
  resumeSubscription,
  fetchPayment,
  capturePayment,
  refundPayment,
  verifyPaymentSignature,
  verifySubscriptionSignature,
  verifyWebhookSignature,
  getRazorpayKeyId,
  toPaise,
  toRupees,
  type RazorpayOrder,
  type RazorpaySubscription,
  type RazorpayPayment,
  type RazorpayWebhookEvent,
  type RazorpayWebhookPayload,
} from "./razorpay";

// Plans
export {
  PLANS,
  FEATURE_COMPARISON,
  getPlan,
  getAllPlans,
  getPlanPrice,
  formatPriceINR,
  getIntervalDiscount,
  calculateSavings,
  hasFeature,
  isWithinLimit,
  getRemainingLimit,
  type PlanDefinition,
  type PlanFeatures,
} from "./plans";

// Subscription management
export {
  getOrCreateCustomer,
  startSubscription,
  activateSubscription,
  handlePaymentFailure,
  cancelSubscription as cancelUserSubscription,
  syncSubscriptionStatus,
  getActiveSubscription,
  isInGracePeriod,
  expireOverdueSubscriptions,
  processRefund,
} from "./subscription";
