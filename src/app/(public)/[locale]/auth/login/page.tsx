"use client";
import { useTranslations } from "@/src/i18n/client";
import { useSearchParams } from "next/navigation";
import { useLocaleRouter as useRouter } from "@/src/i18n/client";
import { Suspense, useEffect, useState } from "react";
import LogingPage from "./LogingPage";
import { toast } from "sonner";
import z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
type LoginFormData = z.infer<typeof loginSchema>;

function LoginFormWrapper() {
  const t = useTranslations();
  const [mounted, setMounted] = useState(false);
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const [csrf, setCsrf] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    setMounted(true);
    fetch("/api/auth/csrf", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCsrf(d));
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  if (!mounted) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": csrf,
        },
        credentials: "include",
        body: JSON.stringify({ ...data, callbackUrl }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        toast.error(t(errData.error || "Login failed"));
        return;
      }

      const d = await res.json();
      toast.success(t("Login Success"));
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      router.replace(d.redirectTo);
      router.refresh();
    } catch {
      toast.error(t("Login failed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <LogingPage
      handleSubmit={handleSubmit}
      onSubmit={onSubmit}
      register={register}
      errors={errors}
      showPassword={showPassword}
      setShowPassword={setShowPassword}
      isLoading={isLoading}
    />
  );
}

export default function LoginPage() {
  const t = useTranslations();
  return (
    <Suspense fallback={<div>{t("Loading....")}</div>}>
      <LoginFormWrapper />
    </Suspense>
  );
}
