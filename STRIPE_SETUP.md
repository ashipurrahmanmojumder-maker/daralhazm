# Stripe Test-Mode Integration Setup

> This guide is for isolated development testing only. Use a DAR AL-HAZM-owned
> Stripe test account and a dedicated development database. Do not configure
> live keys, create real payments, or reuse the source application's account
> without separate approval.

## 🚀 Quick Setup Guide

### 1. Environment Variables

Add these to your `.env.local` file:

```bash
# Use only test-mode keys from a DAR AL-HAZM-owned Stripe account.
STRIPE_SECRET_KEY=sk_test_<test-secret>
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_<test-publishable>

# Webhook Secret (Get from https://dashboard.stripe.com/webhooks)
STRIPE_WEBHOOK_SECRET=whsec_...

# Local development origin
NEXT_PUBLIC_URL=http://localhost:3000
```

### 2. Stripe Dashboard Configuration

1. **Use a brand-owned account**: Never use credentials from the source application.
2. **Get test API keys**: Use test mode in the [Stripe Dashboard](https://dashboard.stripe.com/apikeys)
3. **Set up Webhooks**:
   - Go to [Webhooks page](https://dashboard.stripe.com/webhooks)
   - Configure a test webhook endpoint for the local test environment.
   - Select events: `payment_intent.succeeded`, `payment_intent.payment_failed`
   - Copy webhook secret

### 3. Test Cards

Use these test card numbers:

```
# Successful Payment
4242 4242 4242 4242

# Declined Payment
4000 0000 0000 0002

# Requires Authentication
4000 0025 0000 3155

# Use any future expiry date (e.g., 12/34) and any 3-digit CVC
```

### 4. Production status

Production payment configuration is not authorized by this guide. Before any
live payment work, review the checkout and webhook flows against isolated
services, obtain separate approval, and configure brand-owned production
credentials through the hosting provider's secret manager.

## 🔧 How It Works

1. **Order Creation**: Order created with PENDING status
2. **Checkout Session**: The server creates a Stripe Checkout Session from the persisted order total.
3. **Payment Processing**: Stripe processes the payment in test mode
4. **Webhook**: Stripe sends webhook to update order status
5. **Order Update**: Order marked as PAID/FAILED in database

## 🛠️ Troubleshooting

### Payment Form Not Showing

- Check browser console for errors
- Verify `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is set
- Ensure clientSecret is received from API

### Webhook Not Working

- Check webhook URL is accessible
- Verify webhook secret matches
- Check Stripe dashboard for webhook delivery attempts

### Payment Failing

- Check Stripe dashboard for payment attempts
- Verify card details are correct
- Check for any validation errors

## 📞 Support

- [Stripe Documentation](https://stripe.com/docs)
- [Stripe Support](https://support.stripe.com)
- [Stripe Status](https://status.stripe.com)
