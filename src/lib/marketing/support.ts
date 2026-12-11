export function whatsappSupportLink(phone?: string) {
  return phone && /^\+[1-9]\d{7,14}$/.test(phone) ? "https://wa.me/" + phone.slice(1) : undefined;
}
