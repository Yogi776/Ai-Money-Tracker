/**
 * Razorpay Payment Gateway Integration
 * 
 * Provides:
 * - Order creation for one-time payments
 * - Subscription creation and management
 * - Webhook signature verification
 * - Payment verification
 */

import Razorpay from "razorpay";
import { createHmac } from "crypto";

// Initialize Razorpay client
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

// Types
export interface CreateOrderParams {
  amount: number;        // Amount in paise
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}

export interface CreateSubscriptionParams {
  planId: string;        // Razorpay plan ID
  customerId?: string;   // Razorpay customer ID
  totalCount?: number;   // Number of billing cycles
  notes?: Record<string, string>;
  notifyEmail?: boolean;
  notifySms?: boolean;
}

export interface RazorpayOrder {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: "created" | "attempted" | "paid";
  notes: Record<string, string>;
  created_at: number;
}

export interface RazorpaySubscription {
  id: string;
  entity: string;
  plan_id: string;
  customer_id: string;
  status: "created" | "authenticated" | "active" | "pending" | "halted" | "cancelled" | "completed" | "expired" | "paused";
  current_start: number;
  current_end: number;
  ended_at: number | null;
  quantity: number;
  notes: Record<string, string>;
  charge_at: number;
  offer_id: string | null;
  short_url: string;
  has_scheduled_changes: boolean;
  change_scheduled_at: number | null;
  source: string;
  payment_method: string;
  created_at: number;
}

export interface RazorpayPayment {
  id: string;
  entity: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  order_id: string | null;
  method: string;
  description: string | null;
  bank: string | null;
  wallet: string | null;
  vpa: string | null;
  email: string;
  contact: string;
  notes: Record<string, string>;
  fee: number;
  tax: number;
  error_code: string | null;
  error_description: string | null;
  created_at: number;
}

/**
 * Create a Razorpay order for one-time payment
 */
export async function createOrder(params: CreateOrderParams): Promise<RazorpayOrder> {
  const order = await razorpay.orders.create({
    amount: params.amount,
    currency: params.currency || "INR",
    receipt: params.receipt || `order_${Date.now()}`,
    notes: params.notes || {},
  });
  
  return order as RazorpayOrder;
}

/**
 * Create a Razorpay customer
 */
export async function createCustomer(params: {
  name: string;
  email: string;
  contact?: string;
  notes?: Record<string, string>;
}) {
  const customer = await razorpay.customers.create({
    name: params.name,
    email: params.email,
    contact: params.contact || "",
    notes: params.notes || {},
  });
  
  return customer;
}

/**
 * Create a Razorpay plan for subscriptions
 */
export async function createPlan(params: {
  name: string;
  description?: string;
  amount: number;       // Amount in paise
  currency?: string;
  period: "daily" | "weekly" | "monthly" | "yearly";
  interval: number;     // e.g., 1 for monthly, 3 for quarterly
  notes?: Record<string, string>;
}) {
  const plan = await razorpay.plans.create({
    period: params.period,
    interval: params.interval,
    item: {
      name: params.name,
      description: params.description || "",
      amount: params.amount,
      currency: params.currency || "INR",
    },
    notes: params.notes || {},
  });
  
  return plan;
}

/**
 * Create a subscription
 */
export async function createSubscription(params: CreateSubscriptionParams): Promise<RazorpaySubscription> {
  const subscriptionParams: Record<string, unknown> = {
    plan_id: params.planId,
    total_count: params.totalCount || 12, // Default to 12 billing cycles
    notes: params.notes || {},
  };

  if (params.customerId) {
    subscriptionParams.customer_id = params.customerId;
  }

  if (params.notifyEmail !== undefined) {
    subscriptionParams.customer_notify = params.notifyEmail ? 1 : 0;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const subscription = await razorpay.subscriptions.create(subscriptionParams as any);
  
  return subscription as unknown as RazorpaySubscription;
}

/**
 * Fetch a subscription by ID
 */
export async function fetchSubscription(subscriptionId: string): Promise<RazorpaySubscription> {
  const subscription = await razorpay.subscriptions.fetch(subscriptionId);
  return subscription as unknown as RazorpaySubscription;
}

/**
 * Cancel a subscription
 */
export async function cancelSubscription(subscriptionId: string, cancelAtCycleEnd: boolean = true) {
  const subscription = await razorpay.subscriptions.cancel(subscriptionId, cancelAtCycleEnd);
  return subscription;
}

/**
 * Pause a subscription
 */
export async function pauseSubscription(subscriptionId: string) {
  const subscription = await razorpay.subscriptions.pause(subscriptionId);
  return subscription;
}

/**
 * Resume a paused subscription
 */
export async function resumeSubscription(subscriptionId: string) {
  const subscription = await razorpay.subscriptions.resume(subscriptionId);
  return subscription;
}

/**
 * Fetch a payment by ID
 */
export async function fetchPayment(paymentId: string): Promise<RazorpayPayment> {
  const payment = await razorpay.payments.fetch(paymentId);
  return payment as unknown as RazorpayPayment;
}

/**
 * Capture a payment (for manual capture)
 */
export async function capturePayment(paymentId: string, amount: number, currency: string = "INR") {
  const payment = await razorpay.payments.capture(paymentId, amount, currency);
  return payment;
}

/**
 * Refund a payment
 */
export async function refundPayment(paymentId: string, amount?: number, notes?: Record<string, string>) {
  const refundParams: Record<string, unknown> = {};
  if (amount) refundParams.amount = amount;
  if (notes) refundParams.notes = notes;
  
  const refund = await razorpay.payments.refund(paymentId, refundParams);
  return refund;
}

/**
 * Verify Razorpay payment signature
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { orderId, paymentId, signature } = params;
  const secret = process.env.RAZORPAY_KEY_SECRET!;
  
  const generatedSignature = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  
  return generatedSignature === signature;
}

/**
 * Verify Razorpay subscription signature
 */
export function verifySubscriptionSignature(params: {
  subscriptionId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const { subscriptionId, paymentId, signature } = params;
  const secret = process.env.RAZORPAY_KEY_SECRET!;
  
  const generatedSignature = createHmac("sha256", secret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest("hex");
  
  return generatedSignature === signature;
}

/**
 * Verify Razorpay webhook signature
 */
export function verifyWebhookSignature(body: string, signature: string): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!;
  
  const generatedSignature = createHmac("sha256", webhookSecret)
    .update(body)
    .digest("hex");
  
  return generatedSignature === signature;
}

/**
 * Get Razorpay public key for frontend
 */
export function getRazorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID || "";
}

/**
 * Convert amount to paise (INR)
 */
export function toPaise(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Convert paise to rupees
 */
export function toRupees(paise: number): number {
  return paise / 100;
}

// Webhook event types
export type RazorpayWebhookEvent = 
  | "payment.authorized"
  | "payment.captured"
  | "payment.failed"
  | "order.paid"
  | "subscription.activated"
  | "subscription.charged"
  | "subscription.pending"
  | "subscription.halted"
  | "subscription.cancelled"
  | "subscription.completed"
  | "subscription.updated"
  | "refund.created"
  | "refund.processed"
  | "refund.failed";

export interface RazorpayWebhookPayload {
  entity: string;
  account_id: string;
  event: RazorpayWebhookEvent;
  contains: string[];
  payload: {
    payment?: { entity: RazorpayPayment };
    subscription?: { entity: RazorpaySubscription };
    order?: { entity: RazorpayOrder };
    refund?: { entity: unknown };
  };
  created_at: number;
}
