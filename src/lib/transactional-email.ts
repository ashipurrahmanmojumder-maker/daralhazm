export type EmailLocale = "en" | "ar";

export function emailLocale(acceptLanguage: string | null): EmailLocale {
  return /^ar(?:-|[,;]|$)/i.test(acceptLanguage?.trim() ?? "") ? "ar" : "en";
}

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => entities[character]);
}

type Message = {
  subject: string;
  intro: string;
  name: string;
  details?: string[];
  action?: { label: string; url: string };
  code?: string;
  unsubscribe?: { label: string; url: string };
};

function renderEmail(locale: EmailLocale, message: Message) {
  const rtl = locale === "ar";
  const brand = rtl ? "دار الحزم للعطور" : "DAR AL-HAZM PERFUME";
  const greeting = rtl ? `مرحبًا ${message.name}،` : `Hello ${message.name},`;
  const { subject, intro, details = [], action, code, unsubscribe } = message;
  const html = `<!doctype html><html lang="${locale}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#f7f2e8;color:#26231d;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffdf7;border:1px solid #dfd1b4">
<tr><td align="center" style="padding:24px;background:#142e24;color:#fff7e8;border-bottom:3px solid #aa8c52;font-family:Georgia,Tahoma,serif;font-size:21px">${brand}</td></tr>
<tr><td dir="${rtl ? "rtl" : "ltr"}" align="${rtl ? "right" : "left"}" style="padding:28px;line-height:1.65">
<h1 style="margin:0 0 16px;font-family:Georgia,Tahoma,serif;font-size:26px;color:#142e24">${escapeHtml(subject)}</h1>
<p>${escapeHtml(greeting)}</p><p>${escapeHtml(intro)}</p>
${details.map(line => `<p style="margin:8px 0">${escapeHtml(line)}</p>`).join("")}
${code ? `<p dir="ltr" style="text-align:center;background:#f7f2e8;padding:16px;font-size:28px;letter-spacing:5px">${escapeHtml(code)}</p>` : ""}
${action ? `<p><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#142e24;color:#fff7e8;text-decoration:none;padding:12px 20px">${escapeHtml(action.label)}</a></p>` : ""}
${unsubscribe ? `<p><a href="${escapeHtml(unsubscribe.url)}">${escapeHtml(unsubscribe.label)}</a></p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  const text = [brand, subject, greeting, intro, ...details, code, action && `${action.label}: ${action.url}`,
    unsubscribe && `${unsubscribe.label}: ${unsubscribe.url}`].filter(Boolean).join("\n\n");
  return { subject: `${subject} | ${brand}`, html, text };
}

const marketingCopy = {
  welcome: ["Welcome to DAR AL-HAZM PERFUME", "Thank you for subscribing. Explore our fragrance collections.", "أهلاً بك في دار الحزم للعطور", "شكراً لاشتراكك. تصفّح مجموعاتنا العطرية."],
  "cart-recovery": ["Revisit your shopping bag", "Review your saved items, current prices and availability before ordering.", "راجع حقيبة التسوّق", "راجع المنتجات المحفوظة وأسعارها وتوافرها قبل الطلب."],
  newsletter: ["From DAR AL-HAZM PERFUME", "Discover our fragrance collections.", "من دار الحزم للعطور", "اكتشف مجموعاتنا العطرية."],
  "review-request": ["How was your order?", "If you would like to share your experience, we welcome your feedback.", "كيف كانت تجربتك؟", "يسعدنا سماع رأيك إذا رغبت في مشاركة تجربتك."],
};

export function retentionEmail(kind: keyof typeof marketingCopy, locale: EmailLocale, links: {
  origin: string; action: string; unsubscribe: string;
}) {
  const action = new URL(links.action);
  const unsubscribe = new URL(links.unsubscribe);
  const tokenLink = (url: URL, path: string) => url.pathname === path && url.searchParams.size === 1 &&
    /^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get("token") ?? "");
  if ([action, unsubscribe].some(url => url.protocol !== "https:" || url.origin !== links.origin || url.username || url.password || url.hash) ||
      !tokenLink(unsubscribe, "/email/unsubscribe") ||
      (kind === "cart-recovery" ? !tokenLink(action, "/cart/recovery") : Boolean(action.search))) {
    throw new Error("Invalid retention template links");
  }
  const [subjectEn, introEn, subjectAr, introAr] = marketingCopy[kind];
  const rtl = locale === "ar";
  return renderEmail(locale, {
    name: rtl ? "بك" : "there", subject: rtl ? subjectAr : subjectEn, intro: rtl ? introAr : introEn,
    action: { label: rtl ? "عرض التفاصيل" : "View details", url: action.href },
    unsubscribe: { label: rtl ? "إلغاء الاشتراك" : "Unsubscribe", url: unsubscribe.href },
  });
}

export function verificationEmail(link: string, name: string, locale: EmailLocale) {
  const url = new URL(link);
  if (url.username || url.password || (url.protocol !== "https:" &&
    !(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Invalid verification URL");
  }
  return renderEmail(locale, locale === "ar" ? {
    name, subject: "تأكيد بريدك الإلكتروني", intro: "أكّد بريدك الإلكتروني لإكمال التسجيل. تنتهي صلاحية الرابط بعد ١٥ دقيقة.",
    action: { label: "تأكيد البريد الإلكتروني", url: url.href },
  } : {
    name, subject: "Verify your email", intro: "Verify your email address to complete registration. This link expires in 15 minutes.",
    action: { label: "Verify email", url: url.href },
  });
}

export function passwordResetEmail(code: string, name: string, locale: EmailLocale) {
  return renderEmail(locale, locale === "ar" ? {
    name, code, subject: "إعادة تعيين كلمة المرور", intro: "استخدم هذا الرمز خلال ١٥ دقيقة. إذا لم تطلب إعادة التعيين، يمكنك تجاهل هذه الرسالة.",
  } : {
    name, code, subject: "Reset your password", intro: "Use this code within 15 minutes. If you did not request a reset, you can ignore this email.",
  });
}

const orderCopy = {
  received: ["Order received", "We received your order. Payment is due on delivery.", "تم استلام طلبك", "استلمنا طلبك. يُستحق الدفع عند التسليم."],
  paid: ["Payment confirmed", "Your payment was received and we are preparing your order.", "تم تأكيد الدفع", "استلمنا دفعتك ونعمل على تجهيز طلبك."],
  shipped: ["Order shipped", "Your order is on its way.", "تم شحن طلبك", "طلبك في الطريق إليك."],
  delivered: ["Order delivered", "Your order has been delivered.", "تم تسليم طلبك", "تم تسليم طلبك."],
  cancelled: ["Order cancelled", "Your order has been cancelled.", "تم إلغاء طلبك", "تم إلغاء طلبك."],
  refunded: ["Refund confirmed", "Your refund has been issued. Your payment provider determines when it appears.", "تم تأكيد رد المبلغ", "تم رد المبلغ. يحدد مزود الدفع موعد ظهوره في حسابك."],
};

export function orderEmail(
  event: keyof typeof orderCopy,
  data: { id: string; name: string; amount?: number; items?: { name: string; quantity: number; price: number }[] },
  locale: EmailLocale,
) {
  const [subject, intro, subjectAr, introAr] = orderCopy[event];
  const rtl = locale === "ar";
  const money = new Intl.NumberFormat(rtl ? "ar-AE" : "en-AE", { style: "currency", currency: "AED" });
  const details = [rtl ? `رقم الطلب: ${data.id}` : `Order: ${data.id}`];
  for (const item of data.items ?? []) details.push(`${item.name} × ${item.quantity} · ${money.format(item.price * item.quantity)}`);
  if (data.amount !== undefined) {
    const label = event === "refunded" ? (rtl ? "المبلغ المسترد" : "Refund amount") : (rtl ? "الإجمالي" : "Total");
    details.push(`${label}: ${money.format(data.amount)}`);
  }
  return renderEmail(locale, { subject: rtl ? subjectAr : subject, intro: rtl ? introAr : intro, name: data.name, details });
}
