import { emailLocale, orderEmail, passwordResetEmail, verificationEmail } from "@/src/lib/transactional-email";

test.each(["en", "ar"])("verification in %s escapes text and URL attributes", locale => {
  const mail = verificationEmail("http://127.0.0.1:3487/auth/verify?token=fixture&source=test", '<img src=x>', locale);
  expect(mail.html).toContain(`lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"`);
  expect(mail.html).toContain("&lt;img src=x&gt;");
  expect(mail.html).toContain("fixture&amp;source=test");
  expect(mail.text).toContain("fixture&source=test");
});

test.each(["javascript:alert(1)", "http://public.example.test/verify", "https://user@host.test/verify"])(
  "verification rejects unsafe URL %s",
  url => expect(() => verificationEmail(url, "Customer", "en")).toThrow("Invalid verification URL"),
);

test("Arabic reset code remains left-to-right and has plain-text parity", () => {
  const mail = passwordResetEmail("012345", "عميل", emailLocale("ar-AE,en;q=0.8"));
  expect(mail.html).toMatch(/dir="ltr"[^>]*>012345<\/p>/);
  expect(mail.html).toContain('lang="ar" dir="rtl"');
  expect(mail.text).toContain("012345");
  expect(emailLocale(null)).toBe("en");
});

test.each(["received", "paid", "shipped", "delivered", "cancelled", "refunded"])(
  "renders English and Arabic order %s fixtures",
  event => {
    const data = { id: "<fixture>", name: "Guest & Co", amount: 135 };
    const english = orderEmail(event, data, "en");
    const arabic = orderEmail(event, data, "ar");
    expect(english.html).toContain('dir="ltr"');
    expect(english.html).toContain("&lt;fixture&gt;");
    expect(english.text).toContain("AED");
    expect(arabic.html).toContain('dir="rtl"');
    expect(arabic.subject).toMatch(/[\u0600-\u06ff]/);
    if (event === "cancelled") expect(english.text).not.toMatch(/refund/i);
    if (event === "refunded") expect(english.text).toContain("Refund amount");
  },
);
