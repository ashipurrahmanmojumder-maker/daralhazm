import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createServer, request } from "node:http";
import { connect } from "node:net";

const fixedHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Strict-Transport-Security": "max-age=86400",
};
const hopHeaders = ["connection", "keep-alive", "proxy-authorization", "proxy-authenticate", "te", "trailer", "transfer-encoding", "upgrade"];
const digest = value => createHash("sha256").update(value).digest();
const maxWebhookBytes = 256 * 1024;

export function isValidStripeSignature(header, body, secret, now = Date.now()) {
  if (!secret || typeof header !== "string") return false;
  const parts = header.split(",");
  const times = parts.filter(part => /^t=\d+$/.test(part));
  if (times.length !== 1) return false;
  const time = times[0].slice(2);
  if (Math.abs(Math.floor(now / 1000) - Number(time)) > 300) return false;
  const expected = createHmac("sha256", secret).update(time + ".").update(body).digest();
  return parts.some(part => /^v1=[a-f0-9]{64}$/.test(part) &&
    timingSafeEqual(Buffer.from(part.slice(3), "hex"), expected));
}

function safeHeaders(headers) {
  const nominated = String(headers.connection ?? "").toLowerCase().split(",").map(s => s.trim());
  return Object.fromEntries(Object.entries(headers).filter(([key]) =>
    !["cache-control", "x-robots-tag", "strict-transport-security"].includes(key) && !hopHeaders.includes(key) && !nominated.includes(key) && !key.startsWith("x-middleware-") &&
    !key.startsWith("x-nextjs-") && !key.startsWith("x-matched-path") && !key.startsWith("x-invoke-") &&
    !key.startsWith("x-forwarded-") && key !== "forwarded" && key !== "authorization"));
}

// Next can construct locale redirects from its private listener behind the proxy.
// Match only that listener and checkout routes. Keep the encoded query intact.
function checkoutLocation(location, origin, upstreamPort) {
  const match = /^https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)(\/(?:ar\/)?checkout(?:\/success)?\/?(?:[?#].*)?)$/i.exec(location);
  return match && match[1] === String(upstreamPort) ? origin.origin + match[2] : location;
}

export function createPreviewIngress({ origin, token, upstreamPort, webhookSecret }) {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token ?? "")) throw new Error("Preview ingress token is invalid");
  const expected = digest("Basic " + Buffer.from("preview:" + token).toString("base64"));
  const deny = (res, status, extra = {}) => {
    res.writeHead(status, { ...fixedHeaders, ...extra });
    res.end();
  };

  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000 }, async (req, res) => {
    try {
      const path = req.url || "";
      if (!path.startsWith("/") || path.startsWith("//") || /[\\\r\n]/.test(path)) return deny(res, 400);
      if (path === "/healthz" && ["GET", "HEAD"].includes(req.method)) {
        const probe = connect({ host: "127.0.0.1", port: upstreamPort });
        probe.setTimeout(1500);
        probe.once("connect", () => { probe.destroy(); deny(res, 204); });
        probe.once("error", () => deny(res, 503));
        probe.once("timeout", () => { probe.destroy(); deny(res, 503); });
        return;
      }

      const webhook = path === "/api/webhook" && req.method === "POST";
      const authorization = req.headers.authorization;
      let body;
      if (webhook && webhookSecret) {
        if (!req.headers["stripe-signature"]) return deny(res, 403);
        if (Number(req.headers["content-length"]) > maxWebhookBytes) return deny(res, 413);
        const chunks = [];
        let length = 0;
        for await (const chunk of req) {
          length += chunk.length;
          if (length > maxWebhookBytes) {
            deny(res, 413);
            return;
          }
          chunks.push(chunk);
        }
        body = Buffer.concat(chunks, length);
        if (!isValidStripeSignature(req.headers["stripe-signature"], body, webhookSecret)) return deny(res, 403);
      } else if (!authorization || !timingSafeEqual(digest(authorization), expected)) {
        return deny(res, 401, { "WWW-Authenticate": 'Basic realm="Protected Preview", charset="UTF-8"' });
      }
      // Exact webhook path is disabled unless a sandbox signing secret was configured.
      if (webhook && !webhookSecret) return deny(res, 404);

      const headers = {
        ...safeHeaders(req.headers),
        host: origin.host,
        "x-forwarded-host": origin.host,
        "x-forwarded-proto": "https",
        "x-forwarded-port": "443",
        "x-forwarded-for": req.socket.remoteAddress ?? "unknown",
      };
      if (body) headers["content-length"] = String(body.length);
      const upstream = request({
        hostname: "127.0.0.1", port: upstreamPort, method: req.method, path, headers, timeout: 30000,
      }, response => {
        const status = response.statusCode ?? 502;
        const outgoing = safeHeaders(response.headers);
        if (outgoing.location && [301, 302, 303, 307, 308].includes(status)) {
          outgoing.location = checkoutLocation(outgoing.location, origin, upstreamPort);
        }
        res.writeHead(status, { ...outgoing, ...fixedHeaders });
        response.pipe(res);
      });
      upstream.on("error", () => res.headersSent ? res.destroy() : deny(res, 502));
      upstream.on("timeout", () => upstream.destroy());
      res.on("close", () => upstream.destroy());
      if (body) upstream.end(body);
      else req.pipe(upstream);
    } catch {
      if (!res.headersSent) deny(res, 400);
      else res.destroy();
    }
  });
  server.on("upgrade", (_request, socket) => socket.destroy());
  return server;
}
