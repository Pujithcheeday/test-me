"use client";

import React from "react";
import { AcademySidebar } from "@/components/navigation/AcademySidebar";

export function AppShell({
  children,
  hideChrome = false,
  fullBleed = false,
}: {
  children: React.ReactNode;
  hideChrome?: boolean;
  fullBleed?: boolean;
}) {
  if (hideChrome || fullBleed) {
    return (
      <main className="min-h-screen w-full bg-[#080A10] text-[#F8F9FC]">
        {children}
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#080A10] text-[#F8F9FC]">
      <AcademySidebar />
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
