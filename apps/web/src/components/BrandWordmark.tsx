import React from "react";

export function BrandWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 22 : 26}
        height={compact ? 22 : 26}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="6"
          fill="#24182D"
          stroke="#EADFFF"
          strokeOpacity="0.28"
        />
        {/* Split spotlight beams */}
        <path d="M14 5L6.5 22H12.8L14 5Z" fill="#592CE5" />
        <path d="M14 5L15.2 22H21.5L14 5Z" fill="#EADFFF" fillOpacity="0.88" />
        <circle cx="14" cy="5.5" r="2" fill="#D5FA73" />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-[#EADFFF]">
        test-me
      </span>
    </span>
  );
}
