"use client";

import { ReactNode } from "react";

interface CheckoutStepProps {
  children: ReactNode;
  className?: string;
}

export function CheckoutStep({ children, className = "" }: CheckoutStepProps) {
  return (
    <section
      className={`shopping-panel p-4 sm:p-6 lg:p-8 ${className}`}
    >
      {children}
    </section>
  );
}
