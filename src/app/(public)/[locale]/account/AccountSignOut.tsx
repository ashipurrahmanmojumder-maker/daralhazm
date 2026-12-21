"use client";

import { useLogout } from "@/src/hooks/useAuth";

export default function AccountSignOut({ label, redirectTo }: { label: string; redirectTo: string }) {
  const logout = useLogout(redirectTo);
  return (
    <button type="button" onClick={() => { void logout(); }} className="inline-flex min-h-11 items-center text-sm font-semibold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      {label}
    </button>
  );
}
