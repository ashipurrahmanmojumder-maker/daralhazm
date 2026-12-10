import { sendMail } from "./email-transport";
import { escapeHtml, orderEmail, passwordResetEmail, type EmailLocale } from "./transactional-email";
export { isEmailConfigured, sendMail } from "./email-transport";

type EmailOrder = {
  id: string;
  totalAmount: number;
  paymentMethod: string;
  items: { product: { name: string }; quantity: number; price: number }[];
};

export async function sendOrderConfirmationEmail(
  order: EmailOrder,
  user: { firstName: string; email: string },
  locale: EmailLocale = "en",
) {
  const template = orderEmail(order.paymentMethod === "STRIPE" ? "paid" : "received", {
    id: order.id,
    name: user.firstName,
    amount: order.totalAmount,
    items: order.items.map(({ product, quantity, price }) => ({ name: product.name, quantity, price })),
  }, locale);
  return sendMail({ to: user.email, ...template }, `order-confirmation/${order.id}`);
}

export async function sendMembershipCardEmail(card: any, user: any) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Your Membership Card</title>
      <style>
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: #fff; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        .header { text-align: center; border-bottom: 1px solid #eee; padding-bottom: 20px; margin-bottom: 20px; }
        .logo { font-size: 24px; font-weight: bold; color: #1a1a1a; letter-spacing: 1px; }
        .card-preview { background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%); padding: 20px; border-radius: 16px; color: #000; margin: 20px 0; text-align: center; }
        .card-number { font-family: monospace; font-size: 24px; letter-spacing: 2px; margin: 15px 0; font-weight: bold; }
        .details { margin-top: 20px; }
        .detail-row { display: flex; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
        .label { color: #666; font-size: 14px; }
        .value { font-weight: bold; }
        .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #999; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="logo">DAR AL-HAZM PERFUME</div>
          <p>Welcome to our exclusive membership club</p>
        </div>
        
        <h3>Hello ${escapeHtml(user.firstName)},</h3>
        <p>We are delighted to present your digital membership card. Please keep this code handy for your exclusive benefits.</p>

        <div class="card-preview">
          <div style="font-size: 14px; font-weight: bold; opacity: 0.8;">DAR AL-HAZM PERFUME MEMBERSHIP</div>
          <div class="card-number">${escapeHtml(card.cardNumber)}</div>
          <div style="font-size: 12px; font-weight: bold;">${escapeHtml(card.membershipType)}</div>
        </div>

        <div class="details">
          <div class="detail-row">
            <span class="label">Card Holder</span>
            <span class="value">${escapeHtml(card.cardHolderName)}</span>
          </div>
          <div class="detail-row">
            <span class="label">Expiration Date</span>
            <span class="value">${new Date(card.expirationDate).toLocaleDateString()}</span>
          </div>
          <div class="detail-row">
            <span class="label">Status</span>
            <span class="value" style="color: green;">Active</span>
          </div>
        </div>

        <div class="footer">
          <p>Login to your account to view your full benefits.</p>
          <p>&copy; ${new Date().getFullYear()} DAR AL-HAZM PERFUME. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendMail({ to: user.email, subject: "Your Membership Card - DAR AL-HAZM PERFUME", html });
}

export async function sendPasswordResetEmail(email: string, code: string, firstName: string, locale: EmailLocale, requestKey: string) {
  return sendMail({ to: email, ...passwordResetEmail(code, firstName, locale) }, `password-reset/${requestKey}`);
}
