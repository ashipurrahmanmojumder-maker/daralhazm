"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"; // Using primitives directly for stability
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Settings,
  Menu,
  X,
  LogOut,
  User,
  ChevronDown,
  CreditCard,
  Ticket,
  List,
  Store,
  GalleryHorizontal,
  ShoppingBagIcon,
  GalleryThumbnails,
} from "lucide-react";

import { Button } from "../../components/ui/button";

import { orderReference } from "@/src/lib/admin-orders";
import Loading from "@/src/components/layout/Loading";
import { useLogout } from "@/src/hooks/useAuth";
import NotificationDropdown from "@/src/components/dashboard/NotificationDropdown";

// --- Navigation Data ---
const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description: "Overview & Analytics",
  },
  {
    name: "Hero Manage",
    href: "/dashboard/hero",
    icon: GalleryHorizontal,
    description: "Manage Hero Section",
  },
  {
    name: "Products",
    href: "/dashboard/products",
    icon: Package,
    description: "Manage Inventory",
  },
  {
    name: "Categories",
    href: "/dashboard/category",
    icon: List,
    description: "Manage Categories",
  },
  {
    name: "Orders",
    href: "/dashboard/orders",
    icon: ShoppingCart,
    description: "Order Management",
  },
  {
    name: "Sales",
    href: "/dashboard/sales",
    icon: ShoppingBagIcon,
    description: "Local Order Management",
  },
  {
    name: "Customers",
    href: "/dashboard/customers",
    icon: Users,
    description: "Customer Relations",
  },
  {
    name: "Membership",
    href: "/dashboard/membership",
    icon: CreditCard,
    description: "Manage Cards",
  },
  {
    name: "Coupons",
    href: "/dashboard/coupons",
    icon: Ticket,
    description: "Coupon Management",
  },
  {
    name: "Promotions",
    href: "/dashboard/promotions",
    icon: Ticket,
    description: "Promotion Management",
  },
  {
    name: "Themes",
    href: "/dashboard/themes",
    icon: GalleryThumbnails,
    description: "Manage Pages Content",
  },
  {
    name: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    description: "System Configuration",
  },
];

import { useQuery } from "@apollo/client";
import { GET_STORE_SETTINGS } from "@/src/modules/system/opration";

export default function AdminLayout({
  children,
  user,
}: {
  children: React.ReactNode;
  user: { firstName: string; lastName: string; email: string };
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const { data: settingsData } = useQuery(GET_STORE_SETTINGS);
  const storeSettings = settingsData?.getStoreSettings;

  const pathname = usePathname();
  const logout = useLogout("/auth/login");

  const orderId = pathname.match(/^\/dashboard\/orders\/([^/]+)$/)?.[1];
  const menuButton = React.useRef<HTMLButtonElement>(null);
  const closeButton = React.useRef<HTMLButtonElement>(null);
  const restoreFocus = React.useRef(false);
  React.useEffect(() => {
    if (!sidebarOpen) {
      if (restoreFocus.current) menuButton.current?.focus();
      restoreFocus.current = false;
      return;
    }
    closeButton.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setSidebarOpen(false);
        restoreFocus.current = true;
      }
    }
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => setSidebarOpen(false);
    desktop.addEventListener("change", close);
    window.addEventListener("keydown", onKey);
    return () => {
      desktop.removeEventListener("change", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [sidebarOpen]);

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground font-sans">
      {/* Mobile Sidebar Backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside id="admin-menu"
        className={`
          fixed top-0 left-0 z-50 h-full w-72 max-w-[94vw] shrink-0 bg-card border-r border-border shadow-xl transform transition-transform duration-300 ease-in-out
          motion-reduce:transition-none lg:static lg:visible lg:w-60 xl:w-64 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "invisible -translate-x-full"}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Logo Area */}
          <div className="flex items-center justify-between gap-2 shrink-0 min-h-16 px-4 py-3 border-b border-border bg-card">
            <Link href="/dashboard" onClick={() => setSidebarOpen(false)} className="min-w-0">
              <div className="flex flex-col">
                {storeSettings?.logoUrl ? (
                  <img
                    src={storeSettings.logoUrl}
                    alt={storeSettings.storeName || "Logo"}
                    className="h-8 object-contain"
                  />
                ) : (
                  <span className="font-cormorant line-clamp-2 break-words text-xl leading-tight font-bold text-primary">
                    {storeSettings?.storeName || "Store"}
                  </span>
                )}
                <span className="text-xs text-muted-foreground uppercase tracking-wider">
                  Admin Panel
                </span>
              </div>
            </Link>
            <button
              ref={closeButton} aria-label="Close navigation"
              onClick={() => { restoreFocus.current = true; setSidebarOpen(false); }}
              className="lg:hidden p-1 rounded-md hover:bg-muted text-muted-foreground"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav aria-label="Admin" className="min-h-0 flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
            {navigation.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`
                    group flex items-center px-3 py-2 text-sm font-medium rounded-xl transition-all duration-200
                    ${isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-primary/10 hover:text-primary"
                    }
                  `}
                >
                  <item.icon
                    className={`w-5 h-5 mr-3 shrink-0 ${isActive
                      ? "text-primary-foreground"
                      : "text-muted-foreground group-hover:text-primary"
                      }`}
                  />
                  <div>
                    <div className="font-medium">{item.name}</div>
                    <div
                      className={`text-[10px] ${isActive
                        ? "text-primary-foreground/80"
                        : "text-muted-foreground"
                        }`}
                    >
                      {item.description}
                    </div>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* User Profile (Bottom Sidebar) */}
          <div className="shrink-0 p-3 border-t border-border bg-card">
            <DropdownMenuPrimitive.Root
              open={userMenuOpen}
              onOpenChange={setUserMenuOpen}
            >
              <DropdownMenuPrimitive.Trigger asChild>
                <button className="w-full flex items-center p-2 rounded-xl hover:bg-muted transition-colors focus-visible:ring-2">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center border border-border">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="ml-3 flex-1 text-left overflow-hidden">
                    <p className="text-sm font-medium text-foreground truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {user.email}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-muted-foreground transition-transform ${userMenuOpen ? "rotate-180" : ""
                      }`}
                  />
                </button>
              </DropdownMenuPrimitive.Trigger>

              <DropdownMenuPrimitive.Portal>
                <DropdownMenuPrimitive.Content
                  className="z-50 min-w-[14rem] overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2"
                  sideOffset={8}
                  align="start"
                >
                  <DropdownMenuPrimitive.Item className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 hover:bg-muted">
                    <Link href="/" className="flex items-center w-full">
                      <Store className="w-4 h-4 mr-2" /> Visit Store
                    </Link>
                  </DropdownMenuPrimitive.Item>
                  <DropdownMenuPrimitive.Separator className="-mx-1 my-1 h-px bg-muted" />
                  <DropdownMenuPrimitive.Item onSelect={() => { void logout(); }} className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-destructive/10 focus:text-destructive hover:bg-destructive/10 text-destructive">
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuPrimitive.Item>
                </DropdownMenuPrimitive.Content>
              </DropdownMenuPrimitive.Portal>
            </DropdownMenuPrimitive.Root>
          </div>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div inert={sidebarOpen} className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between shrink-0 h-14 px-3 sm:px-5 bg-background/80 backdrop-blur-md border-b border-border">
          <div className="flex items-center gap-4">
            <button
              ref={menuButton} aria-label="Open navigation" aria-controls="admin-menu" aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md hover:bg-muted text-foreground transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm font-medium">
              <Link className={orderId ? "hidden sm:inline" : ""} href="/dashboard">Dashboard</Link>
              {orderId ? <>
                <span className="hidden sm:inline">/</span><Link href="/dashboard/orders">Orders</Link>
                <span>/</span><span>{orderReference(orderId)}</span>
              </> : pathname !== "/dashboard" && <>
                <span>/</span><span className="max-w-24 truncate capitalize sm:max-w-xs">{pathname.split("/").pop()?.replaceAll("-", " ")}</span>
              </>}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications Dropdown */}
            <NotificationDropdown />

            {/* Quick Actions (Desktop) */}
            <div className="hidden lg:flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="hidden xl:flex">
                <Link href="/dashboard/products/add"><Package className="w-4 h-4 mr-2" /> Add product</Link>
              </Button>
              <Button asChild variant="luxury" size="sm">
                <Link href="/dashboard/orders"><ShoppingCart className="w-4 h-4 mr-2" /> View orders</Link>
              </Button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 xl:p-6 bg-muted/10">
          <Suspense fallback={<Loading />}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
