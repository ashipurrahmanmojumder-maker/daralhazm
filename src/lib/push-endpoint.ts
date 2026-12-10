const allowedHosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

export function isPushEndpoint(value: string) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password &&
    !url.port && !url.hash &&
    (allowedHosts.has(url.hostname) || url.hostname.endsWith(".notify.windows.com"));
}
