"use client";

import { useTranslations } from "@/src/i18n/client";
import { useEffect, useState } from "react";
import Link from "@/src/i18n/client";
import { Eye, EyeOff, Mail, Lock, User, Phone, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/src/components/ui/button";
import { RegisterInput, registerSchema } from "@/src/lib/zod";
import { toast } from "sonner";
import { useLocaleRouter as useRouter } from "@/src/i18n/client";

export default function RegisterPage() {
  const t = useTranslations();
  const [mounted, setMounted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [csrf, setCsrf] = useState("");
  const router = useRouter();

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
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  if (!mounted) {
    return (
      <div className="shopping-experience min-h-[65vh]  flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const onSubmit = async (data: RegisterInput) => {
    setIsLoading(true);
    try {
      // Simulate API call
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": csrf,
        },
        credentials: "include",
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        toast.error(t("Register Failed"));
        throw new Error(errData.error || "Register failed");
      }

      const d = await res.json();

      // Show success message with email verification info
      toast.success(
        "Account created successfully! Please check your email to verify your account."
      );

      // Redirect to a verification pending page or show verification info
      router.push("/auth/verify-pending");
    } catch (error) {
      console.error("Register error:", error);
      toast.error(t("Register Failed"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="shopping-experience min-h-[65vh] mt-4  flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Logo */}
          <div className="text-center">
            <h2 className="mt-6 text-3xl font-cormorant font-bold text-foreground ">{t("Create Account")}            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Create an account to save your details and view your orders.")}
            </p>
          </div>

          {/* Form */}
          <motion.form
            className="mt-8 space-y-6 bg-background p-8 rounded-2xl shadow-luxury"
            onSubmit={handleSubmit(onSubmit)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="space-y-4">
              {/* Name Fields */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="firstName"
                    className="block text-sm font-medium text-foreground  mb-2"
                  >{t("First Name")}                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <input
                      {...register("firstName")}
                      type="text"
                      className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.firstName ? "border-red-500" : "border-border "
                        }`}
                      placeholder={t("First name")}
                    />
                  </div>
                  {errors.firstName && (
                    <p className="mt-1 text-sm text-red-600">
                      {t(errors.firstName.message ?? "")}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="lastName"
                    className="block text-sm font-medium text-foreground  mb-2"
                  >{t("Last Name")}                  </label>
                  <input
                    {...register("lastName")}
                    type="text"
                    className={`block w-full px-3 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.lastName ? "border-red-500" : "border-border "
                      }`}
                    placeholder={t("Last name")}
                  />
                  {errors.lastName && (
                    <p className="mt-1 text-sm text-red-600">
                      {t(errors.lastName.message ?? "")}
                    </p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-foreground  mb-2"
                >{t("Email Address")}                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <input
                    {...register("email")}
                    type="email"
                    className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.email ? "border-red-500" : "border-border "
                      }`}
                    placeholder={t("Enter your email")}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600">
                    {t(errors.email.message ?? "")}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-foreground  mb-2"
                >{t("Phone Number")}                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <input
                    {...register("phoneNumber")}
                    type="tel"
                    className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.phoneNumber ? "border-red-500" : "border-border "
                      }`}
                    placeholder="+971 50 123 4567"
                  />
                </div>
                {errors.phoneNumber && (
                  <p className="mt-1 text-sm text-red-600">
                    {t(errors.phoneNumber.message ?? "")}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-foreground  mb-2"
                >{t("Password")}                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <input
                    {...register("password")}
                    type={showPassword ? "text" : "password"}
                    className={`block w-full pl-10 pr-10 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.password ? "border-red-500" : "border-border "
                      }`}
                    placeholder={t("Create a password")}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5 text-muted-foreground hover:text-foreground " />
                    ) : (
                      <Eye className="h-5 w-5 text-muted-foreground hover:text-foreground " />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600">
                    {t(errors.password.message ?? "")}
                  </p>
                )}
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-foreground  mb-2"
                >{t("Confirm Password")}                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <input
                    {...register("confirmPassword")}
                    type={showConfirmPassword ? "text" : "password"}
                    className={`block w-full pl-10 pr-10 py-3 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent transition-all duration-300 ${errors.confirmPassword
                      ? "border-red-500"
                      : "border-border "
                      }`}
                    placeholder={t("Confirm your password")}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-5 w-5 text-muted-foreground hover:text-foreground " />
                    ) : (
                      <Eye className="h-5 w-5 text-muted-foreground hover:text-foreground " />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-600">
                    {t(errors.confirmPassword.message ?? "")}
                  </p>
                )}
              </div>

              {/* Terms */}
              <div className="flex items-start">
                <input
                  {...register("terms")}
                  type="checkbox"
                  className="h-4 w-4 text-primary  focus:ring-ring border-border  rounded mt-1"
                />
                <label
                  htmlFor="terms"
                  className="ml-2 block text-sm text-foreground "
                >{t("I agree to the")}{" "}
                  <Link
                    href="/terms"
                    className="text-primary  hover:text-primary "
                  >{t("Terms of Service")}                  </Link>{" "}{t("and")}{" "}
                  <Link
                    href="/privacy"
                    className="text-primary  hover:text-primary "
                  >{t("Privacy Policy")}                  </Link>
                </label>
              </div>
              {errors.terms && (
                <p className="mt-1 text-sm text-red-600">
                  {t(errors.terms.message ?? "")}
                </p>
              )}
            </div>

            {/* Submit button */}
            <Button
              type="submit"
              variant="luxury"
              size="xl"
              className="w-full group"
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="w-5 h-5 border-2 border-charcoal-900 border-t-transparent rounded-full animate-spin mr-2" />{t("Creating account...")}                </div>
              ) : (
                <>{t("Create Account")}                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </Button>

            {/* Sign in link */}
            <div className="text-center">
              <p className="text-sm text-muted-foreground">{t("Already have an account?")}{" "}
                <Link
                  href="/auth/login"
                  className="font-medium text-primary  hover:text-primary "
                >{t("Sign in here")}                </Link>
              </p>
            </div>
          </motion.form>
        </motion.div>
      </div>
    </div>
  );
}
