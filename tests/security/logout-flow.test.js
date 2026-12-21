import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useLogout } from "@/src/hooks/useAuth";
import { csrfFetch } from "@/src/lib/csrf-fetch";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { POST } from "@/src/app/api/auth/logout/route";
import { verifyCsrf } from "@/src/lib/csrf";
import { revokeSession } from "@/src/lib/session";
import { languagePath } from "@/src/i18n/locale";
import { translator } from "@/src/i18n/messages";

jest.mock("react", () => ({ ...jest.requireActual("react"), useRef: jest.fn((value) => ({ current: value })) }));
jest.mock("@tanstack/react-query", () => ({ useQueryClient: jest.fn(), useQuery: jest.fn() }));
jest.mock("@/src/lib/csrf-fetch", () => ({ csrfFetch: jest.fn() }));
jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("@/src/lib/csrf", () => ({ verifyCsrf: jest.fn() }));
jest.mock("@/src/lib/session", () => ({ revokeSession: jest.fn() }));

const removeQueries = jest.fn();
const replace = jest.fn();
const source = (path) => readFileSync(join(process.cwd(), path), "utf8");

beforeEach(() => {
  jest.clearAllMocks();
  useQueryClient.mockReturnValue({ removeQueries });
  global.window = { location: { replace } };
});
afterEach(() => { delete global.window; });

test.each(["/auth/login", "/ar/auth/login"])("logout posts with credentials then clears auth cache and replaces history: %s", async (destination) => {
  csrfFetch.mockResolvedValueOnce({ ok: true });
  await useLogout(destination)();
  expect(csrfFetch).toHaveBeenCalledWith("/api/auth/logout", { method: "POST", credentials: "include" });
  expect(removeQueries).toHaveBeenCalledWith({ queryKey: ["auth", "me"] });
  expect(replace).toHaveBeenCalledWith(destination);
  expect(toast.error).not.toHaveBeenCalled();
});

test.each([403, 503])("HTTP %s cannot pretend to sign out and permits retry", async (status) => {
  csrfFetch.mockResolvedValueOnce({ ok: false, status }).mockResolvedValueOnce({ ok: true });
  const logout = useLogout("/auth/login");
  await logout();
  expect(removeQueries).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalledTimes(1);
  await logout();
  expect(replace).toHaveBeenCalledTimes(1);
});

test("network or token acquisition failure does not clear authentication or redirect", async () => {
  csrfFetch.mockRejectedValueOnce(new Error("unavailable"));
  await useLogout("/auth/login")();
  expect(toast.error).toHaveBeenCalledTimes(1);
  expect(removeQueries).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("duplicate in-flight logout selections send only one request", async () => {
  let complete;
  csrfFetch.mockImplementationOnce(() => new Promise(resolve => { complete = resolve; }));
  const logout = useLogout("/auth/login");
  const first = logout();
  await logout();
  expect(csrfFetch).toHaveBeenCalledTimes(1);
  complete({ ok: true });
  await first;
  expect(replace).toHaveBeenCalledTimes(1);
});

test("logout API rejects invalid CSRF without revoking a session", async () => {
  verifyCsrf.mockResolvedValueOnce(false);
  expect((await POST()).status).toBe(403);
  expect(revokeSession).not.toHaveBeenCalled();
});

test("logout API acknowledges a successful revocation", async () => {
  verifyCsrf.mockResolvedValueOnce(true);
  revokeSession.mockResolvedValueOnce(undefined);
  const result = await POST();
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ ok: true });
  expect(revokeSession).toHaveBeenCalledTimes(1);
});

test("logout API fails closed if session revocation fails", async () => {
  verifyCsrf.mockResolvedValueOnce(true);
  revokeSession.mockRejectedValueOnce(new Error("unavailable"));
  expect((await POST()).status).toBe(503);
});

test("administrator menu action shares the protected logout hook", () => {
  const admin = source("src/app/(admin)/AdminLayoutClient.tsx");
  expect(admin).toContain('const logout = useLogout("/auth/login")');
  expect(admin).toMatch(/<DropdownMenuPrimitive\.Item onSelect=\{\(\) => \{ void logout\(\); \}\}[^>]*>\s*<LogOut[^>]*\/> Sign Out/);
});

test("customer account supplies localized sign-out control and uses the shared logout hook", () => {
  const account = source("src/app/(public)/[locale]/account/layout.tsx");
  const button = source("src/app/(public)/[locale]/account/AccountSignOut.tsx");
  expect(account).toContain('<AccountSignOut label={t("Sign out")} redirectTo={languagePath(locale, "/auth/login")} />');
  expect(button).toContain("const logout = useLogout(redirectTo)");
  expect(button).toContain('<button type="button" onClick={() => { void logout(); }}');
  expect(languagePath("en", "/auth/login")).toBe("/auth/login");
  expect(languagePath("ar", "/auth/login")).toBe("/ar/auth/login");
  expect(translator("ar")("Sign out")).not.toBe("Sign out");
});
