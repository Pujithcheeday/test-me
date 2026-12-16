"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Mic,
  Presentation,
  Scale,
  Settings,
  Theater,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { BrandWordmark } from "@/components/BrandWordmark";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Practice",
    items: [
      { href: "/", label: "Showcase", icon: Home },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/practice", label: "Start Practice", icon: Mic },
      { href: "/stages", label: "Virtual Stages", icon: Theater },
      { href: "/arena", label: "Practice Arena", icon: Flame },
      { href: "/practice?scenario=evaluation", label: "Evaluation", icon: Scale },
      { href: "/practice?scenario=pitch", label: "Pitch Simulator", icon: Presentation },
    ],
  },
  {
    title: "Performance",
    items: [
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/history", label: "Practice History", icon: History },
    ],
  },
  {
    title: "Workspace",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function AcademySidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between py-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-4">
          <Link href="/" className="focus-visible:outline-none" aria-label="test-me home">
            {isCollapsed ? (
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#7957FF]/20 text-xs font-bold text-[#B59BFF]">
                tm
              </span>
            ) : (
              <BrandWordmark />
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#F8F9FC]/10 text-[#A6AABD] hover:bg-[#171B27] hover:text-white"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav aria-label="Academy navigation" className="space-y-5 px-2.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!isCollapsed && (
                <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[#A6AABD]/65">
                  {group.title}
                </p>
              )}
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const baseHref = item.href.split("?")[0] ?? item.href;
                  const active =
                    baseHref === "/"
                      ? pathname === "/"
                      : pathname === baseHref && !item.href.includes("?");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? "text-white"
                            : "text-[#A6AABD] hover:bg-[#171B27] hover:text-[#F8F9FC]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebarActivePill"
                            transition={{ type: "spring", stiffness: 360, damping: 32 }}
                            className="absolute inset-0 rounded-xl border border-[#7957FF]/45 bg-[#7957FF]/20"
                          />
                        )}
                        <Icon className="relative z-10 h-4 w-4 shrink-0" />
                        {!isCollapsed && <span className="relative z-10">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {!isCollapsed && (
        <div className="mx-3 rounded-xl border border-[#F8F9FC]/10 bg-[#171B27] p-3 text-[11px] text-[#A6AABD]">
          <div className="flex items-center gap-1.5 font-semibold text-[#56E6AD]">
            <Compass className="h-3.5 w-3.5" />
            <span>Local-first studio</span>
          </div>
          <p className="mt-1 leading-relaxed">
            Audio stays in memory unless saved; camera frames never leave your device.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile compact header */}
      <div className="flex items-center justify-between border-b border-[#F8F9FC]/10 bg-[#10131D] px-4 py-3 lg:hidden">
        <Link href="/" aria-label="test-me home">
          <BrandWordmark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="rounded-lg border border-[#F8F9FC]/15 p-2 text-[#F8F9FC]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-[#080A10]/80 backdrop-blur-xs lg:hidden">
          <aside className="h-full w-64 border-r border-[#F8F9FC]/10 bg-[#10131D]">
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#F8F9FC]/10 bg-[#10131D] transition-[width] duration-300 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          {renderNavContent(collapsed)}
        </div>
      </aside>
    </>
  );
}
