import { useQueryClient } from "@tanstack/react-query";
import { useQuery, UseQueryOptions } from "@tanstack/react-query";
import { useRef } from "react";
import { csrfFetch } from "@/src/lib/csrf-fetch";
import { toast } from "sonner";

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  emailVerified: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
  address?: string;
}

async function fetchMe(): Promise<User | null> {
  const res = await fetch("/api/auth/me", {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });

  if (!res.ok) {
    if (res.status === 401) throw new Error("Not authenticated");
    throw new Error(`Error ${res.status}`);
  }

  return res.json();
}

export function useAuth(options?: Partial<UseQueryOptions<User | null>>) {
  return useQuery<User | null>({
    queryKey: ["auth", "me"],
    queryFn: fetchMe,
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    ...options,
  });
}

// Logout =======================

export function useLogout(redirectTo: string) {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);

  return async function logout() {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await csrfFetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) throw new Error("Logout failed");

      // clear cache
      queryClient.removeQueries({ queryKey: ["auth", "me"] });

      // Unload authenticated client caches and replace the protected page.
      if (!redirectTo) return null;
      window.location.replace(redirectTo);
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      inFlight.current = false;
    }
  };
}
