"use client";

import React, { useMemo } from "react";
import type { AudiencePreset, RoomMode, VenueType } from "@/lib/types";
import type { TimingBand } from "@/lib/clock";

interface TheatreStageSvgProps {
  venue: VenueType;
  roomMode: RoomMode;
  audiencePreset: AudiencePreset;
  timingBand?: TimingBand;
  distractionsEnabled?: boolean;
  raisedHandSeat?: number | null;
  elapsedSec?: number;
  animateHorizon?: boolean;
}

const SEAT_COUNTS: Record<VenueType, number> = {
  meeting_room: 3,
  boardroom: 12,
  auditorium: 40,
};

const BAND_COLORS: Record<TimingBand, string> = {
  pre_green: "#592CE5",
  green: "#D5FA73",
  amber: "#FFBF69",
  red: "#FF867F",
};

function seededOffset(index: number, salt: number): number {
  const hash = ((index + 1) * 2654435761 + salt * 40503) >>> 0;
  return (hash % 1000) / 1000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function TheatreStageSvg({
  venue,
  roomMode,
  audiencePreset,
  timingBand = "pre_green",
  raisedHandSeat = null,
  elapsedSec = 0,
  animateHorizon = false,
}: TheatreStageSvgProps) {
  const seatCount = roomMode === "mirror" ? 0 : SEAT_COUNTS[venue];
  const edgeGlow = BAND_COLORS[timingBand];

  const seats = useMemo(() => {
    const items: Array<{
      id: number;
      x: number;
      y: number;
      scale: number;
      shirt: string;
      hair: string;
      nodOffset: number;
      isJury: boolean;
    }> = [];

    const shirts = ["#592CE5", "#3A2D4F", "#7E5BEF", "#453759", "#6F4E7C", "#EADFFF"];
    const hairs = ["#100F1C", "#2A1F2D", "#4A3642", "#1D1B2A"];

    if (venue === "meeting_room") {
      const xs = [260, 400, 540];
      for (let i = 0; i < 3; i++) {
        items.push({
          id: i,
          x: xs[i] ?? 400,
          y: 265,
          scale: 1.05,
          shirt: shirts[i % shirts.length] ?? "#592CE5",
          hair: hairs[i % hairs.length] ?? "#100F1C",
          nodOffset: seededOffset(i, 1),
          isJury: roomMode === "jury",
        });
      }
    } else if (venue === "boardroom") {
      // Front jury row (4) + second curved row (8)
      const frontXs = [230, 345, 455, 570];
      frontXs.forEach((x, idx) => {
        items.push({
          id: idx,
          x,
          y: 252,
          scale: 0.96,
          shirt: shirts[idx % shirts.length] ?? "#592CE5",
          hair: hairs[idx % hairs.length] ?? "#100F1C",
          nodOffset: seededOffset(idx, 2),
          isJury: roomMode === "jury",
        });
      });
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const x = round2(140 + t * 520);
        const y = round2(304 - Math.sin(t * Math.PI) * 18);
        items.push({
          id: i + 4,
          x,
          y,
          scale: 0.8,
          shirt: shirts[(i + 2) % shirts.length] ?? "#3A2D4F",
          hair: hairs[(i + 1) % hairs.length] ?? "#100F1C",
          nodOffset: seededOffset(i + 4, 3),
          isJury: false,
        });
      }
    } else {
      // Auditorium: 4 staggered curved tiers totaling 40 seats with center aisle
      const rowConfigs = [
        { count: 8, y: 244, scale: 0.88, spread: 490 },
        { count: 10, y: 278, scale: 0.78, spread: 560 },
        { count: 10, y: 312, scale: 0.68, spread: 610 },
        { count: 12, y: 344, scale: 0.58, spread: 660 },
      ];
      let idx = 0;
      for (const row of rowConfigs) {
        const half = row.count / 2;
        for (let c = 0; c < row.count; c++) {
          const sideOffset = c < half ? -24 : 24;
          const norm = (c / (row.count - 1)) * 2 - 1;
          const x = round2(400 + norm * (row.spread / 2) + sideOffset * 0.45);
          const y = round2(row.y - Math.cos(norm * 1.1) * 10);
          items.push({
            id: idx,
            x,
            y,
            scale: row.scale,
            shirt: shirts[idx % shirts.length] ?? "#592CE5",
            hair: hairs[idx % hairs.length] ?? "#100F1C",
            nodOffset: seededOffset(idx, 4),
            isJury: roomMode === "jury" && idx < 4,
          });
          idx++;
        }
      }
    }
    return items;
  }, [venue, roomMode]);

  const leanAngle = audiencePreset === "challenging" ? -2 : audiencePreset === "calm" ? 1 : 0;

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-xl border bg-[#100F1C]"
      style={{ borderColor: `${edgeGlow}55` }}
    >
      <svg
        viewBox="0 0 800 420"
        className="h-full w-full block"
        role="img"
        aria-label={`Stage perspective view: ${venue.replace("_", " ")} in ${roomMode} mode with ${seatCount} audience seats`}
      >
        <defs>
          <linearGradient id="rearWall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#141122" />
            <stop offset="65%" stopColor="#24182D" />
            <stop offset="100%" stopColor="#100F1C" />
          </linearGradient>
          <radialGradient id="jurySpot" cx="50%" cy="62%" r="42%">
            <stop offset="0%" stopColor="#EADFFF" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#100F1C" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#1A1124" />
            <stop offset="50%" stopColor="#2D1D3B" />
            <stop offset="100%" stopColor="#140D1C" />
          </linearGradient>
        </defs>

        {/* Rear auditorium wall */}
        <rect x="0" y="0" width="800" height="420" fill="url(#rearWall)" />

        {/* Ceiling acoustic baffles */}
        {[36, 62, 88].map((y, idx) => (
          <path
            key={y}
            d={`M ${90 + idx * 24} ${y} Q 400 ${y + 18} ${710 - idx * 24} ${y}`}
            stroke="#EADFFF"
            strokeOpacity={0.14 - idx * 0.03}
            strokeWidth="3"
            fill="none"
          />
        ))}

        {/* Warm wall sconces */}
        {[120, 260, 540, 680].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="150" rx="28" ry="42" fill="#FFBF69" fillOpacity="0.08" />
            <rect x={x - 3} y="138" width="6" height="16" rx="3" fill="#FFBF69" fillOpacity="0.65" />
          </g>
        ))}

        {/* Proscenium framing curtains */}
        <path d="M 0 0 L 72 0 L 52 420 L 0 420 Z" fill="url(#curtain)" />
        <path d="M 800 0 L 728 0 L 748 420 L 800 420 Z" fill="url(#curtain)" />

        {/* Subtle timing edge light along top arch */}
        <line
          x1="72"
          y1="8"
          x2="728"
          y2="8"
          stroke={edgeGlow}
          strokeWidth="3"
          strokeOpacity="0.85"
        />

        {/* Stage horizon waveform line */}
        <path
          d={
            animateHorizon
              ? "M 80 205 Q 240 192 400 205 T 720 205"
              : "M 80 205 L 720 205"
          }
          stroke="#592CE5"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Room geometry details */}
        {roomMode === "jury" && (
          <>
            <ellipse cx="400" cy="260" rx="250" ry="70" fill="url(#jurySpot)" />
            <rect
              x="170"
              y="260"
              width="460"
              height="18"
              rx="4"
              fill="#2B1E38"
              stroke="#EADFFF"
              strokeOpacity="0.22"
            />
            {/* Desk lamps */}
            {[240, 400, 560].map((lx) => (
              <g key={lx}>
                <rect x={lx - 10} y="254" width="20" height="5" rx="2" fill="#EADFFF" fillOpacity="0.45" />
                <ellipse cx={lx} cy="252" rx="18" ry="8" fill="#D5FA73" fillOpacity="0.12" />
              </g>
            ))}
          </>
        )}

        {roomMode === "mirror" && (
          <g>
            <rect
              x="210"
              y="120"
              width="380"
              height="210"
              rx="14"
              fill="#171326"
              stroke="#EADFFF"
              strokeOpacity="0.24"
            />
            <text
              x="400"
              y="218"
              textAnchor="middle"
              fill="#EADFFF"
              fillOpacity="0.7"
              fontSize="15"
              fontFamily="var(--font-sans)"
            >
              Mirror & stage horizon
            </text>
            <text
              x="400"
              y="242"
              textAnchor="middle"
              fill="#EADFFF"
              fillOpacity="0.45"
              fontSize="12"
              fontFamily="var(--font-sans)"
            >
              Private preview only — zero images persisted
            </text>
          </g>
        )}

        {/* Audience figures (back-to-front order for proper overlap) */}
        {[...seats].reverse().map((seat) => {
          const gentleBob =
            elapsedSec === 0
              ? 0
              : round2(Math.sin((elapsedSec + seat.nodOffset * 10) * 1.1) * 1.4);
          const handRaised = raisedHandSeat === seat.id;
          return (
            <g
              key={seat.id}
              transform={`translate(${seat.x.toFixed(2)}, ${(seat.y + gentleBob).toFixed(2)}) scale(${seat.scale}) rotate(${leanAngle})`}
            >
              {/* Seat back */}
              <rect
                x="-16"
                y="-6"
                width="32"
                height="28"
                rx="6"
                fill="#1D1529"
                stroke="#EADFFF"
                strokeOpacity={seat.isJury ? "0.28" : "0.12"}
              />
              {/* Torso */}
              <path
                d="M -13 20 C -13 4, 13 4, 13 20 Z"
                fill={seat.shirt}
              />
              {/* Head */}
              <circle cx="0" cy="-6" r="8.5" fill="#D9C7E8" />
              {/* Hair cap */}
              <path
                d="M -8.5 -7 C -8.5 -16, 8.5 -16, 8.5 -7 C 5 -11, -5 -11, -8.5 -7 Z"
                fill={seat.hair}
              />
              {/* Optional raised hand cue */}
              {handRaised && (
                <path
                  d="M 11 10 L 18 -14"
                  stroke="#D5FA73"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              )}
            </g>
          );
        })}

        {/* Foreground stage apron */}
        <path
          d="M 0 385 Q 400 365 800 385 L 800 420 L 0 420 Z"
          fill="#140F20"
          stroke="#EADFFF"
          strokeOpacity="0.16"
        />
      </svg>

      {/* Corner stage badge */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-[#100F1C]/80 px-3 py-1 text-xs text-[#EADFFF]/80 border border-[#EADFFF]/15">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: edgeGlow }}
        />
        <span className="capitalize">{venue.replace("_", " ")}</span>
        <span aria-hidden="true">·</span>
        <span className="capitalize">{roomMode}</span>
        {roomMode !== "mirror" && (
          <>
            <span aria-hidden="true">·</span>
            <span>{seatCount} seats (simulated)</span>
          </>
        )}
      </div>
    </div>
  );
}
