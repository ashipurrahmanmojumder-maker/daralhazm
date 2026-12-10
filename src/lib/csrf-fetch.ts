let pendingToken: Promise<string> | undefined;

function fetchToken() {
  pendingToken ??= fetch("/api/auth/csrf", { cache: "no-store" })
    .then(async (response) => {
      const token: unknown = await response.json();
      if (!response.ok || typeof token !== "string") throw new Error("Request verification unavailable");
      return token;
    })
    .finally(() => { pendingToken = undefined; });
  return pendingToken;
}

export async function csrfFetch(path: string, init: RequestInit) {
  if (!path.startsWith("/api/")) throw new Error("Expected a local API path");
  const headers = new Headers(init.headers);
  headers.set("x-csrf-token", await fetchToken());
  return fetch(path, { ...init, headers });
}
