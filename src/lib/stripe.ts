import "server-only";
import Stripe from "stripe";

export function getStripeWebhookSecret() {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  return secret && /^whsec_[a-zA-Z0-9]{16,}$/.test(secret) &&
    !/placeholder|example|changeme/i.test(secret) ? secret : null;
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key || !/^[sr]k_test_[a-zA-Z0-9]{16,}$/.test(key) ||
    /placeholder|example|changeme/i.test(key)) return null;
  return new Stripe(key, { apiVersion: "2025-07-30.basil", typescript: true, maxNetworkRetries: 1 });
}
