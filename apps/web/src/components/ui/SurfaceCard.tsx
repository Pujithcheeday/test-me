import React from "react";

export function SurfaceCard({
  children,
  className = "",
  interactive = false,
  elevated = false,
}: {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  elevated?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-[#F8F9FC]/10 ${
        elevated ? "bg-[#202536]" : "bg-[#171B27]"
      } p-5 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.65)] ${
        interactive ? "tm-card-interactive" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
