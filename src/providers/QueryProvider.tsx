"use client";

import type React from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApolloProvider } from "@apollo/client";
import { client } from "../lib/graphql-client";
import ScrollToTopWrapper from "../components/layout/ScrollToTopWrapper";
import { useSystemTheme } from "../hooks/useSystemTheme";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <ApolloProvider client={client}>
      <QueryClientProvider client={queryClient}>
        <ScrollToTopWrapper>
          <InnerProvider>{children}</InnerProvider>
        </ScrollToTopWrapper>
        {/* <ReactQueryDevtools initialIsOpen={false} /> */}
      </QueryClientProvider>
    </ApolloProvider>
  );
}

function InnerProvider({ children }: { children: React.ReactNode }) {
  // now useSystemTheme works safely
  const { theme } = useSystemTheme();

  useEffect(() => {
    const root = document.documentElement;
    const dark = theme === "dark";
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark);
    root.style.colorScheme = dark ? "dark" : "light";
  }, [theme]);

  return <ScrollToTopWrapper>{children}</ScrollToTopWrapper>;
}
