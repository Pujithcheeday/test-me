"use client";

import React from "react";
import {
  AudienceCharacter,
  HAIR_PALETTE,
  SHIRT_PALETTE,
  SKIN_PALETTE,
  seededHash,
  type AudiencePersonality,
} from "../characters/AudienceCharacter";

export const JURY_ROLES = [
  { role: "Content & Story", name: "Jury 01" },
  { role: "Vocal Delivery", name: "Jury 02" },
  { role: "Body Language", name: "Jury 03" },
  { role: "Grammar & Clarity", name: "Jury 04" },
  { role: "Objective Fit", name: "Jury 05" },
];

export function JuryPanel3D({
  count = 4,
  z = -2.65,
  activeJuryIndex = null,
  personality = "neutral",
  reducedMotion = false,
}: {
  count?: number;
  z?: number;
  activeJuryIndex?: number | null;
  personality?: AudiencePersonality;
  reducedMotion?: boolean;
}) {
  const clampedCount = Math.max(1, Math.min(5, count));
  const spacing = 1.45;
  const startX = -((clampedCount - 1) * spacing) / 2;

  return (
    <group>
      {/* Conference / Jury Table */}
      <mesh position={[0, 0.44, z + 0.32]} receiveShadow castShadow>
        <boxGeometry args={[Math.max(3.6, clampedCount * spacing + 0.8), 0.08, 0.78]} />
        <meshStandardMaterial color="#1F2334" roughness={0.5} metalness={0.18} />
      </mesh>
      {/* Table modesty panel */}
      <mesh position={[0, 0.22, z + 0.68]}>
        <boxGeometry args={[Math.max(3.5, clampedCount * spacing + 0.7), 0.42, 0.05]} />
        <meshStandardMaterial color="#141825" roughness={0.85} />
      </mesh>

      {Array.from({ length: clampedCount }).map((_, idx) => {
        const x = startX + idx * spacing;
        const isActive = activeJuryIndex === idx;
        return (
          <group key={idx}>
            {/* Chair */}
            <mesh position={[x, 0.36, z - 0.16]}>
              <boxGeometry args={[0.56, 0.72, 0.44]} />
              <meshStandardMaterial color="#161924" roughness={0.85} />
            </mesh>
            {/* Laptop / Notebook on table */}
            <mesh position={[x - 0.15, 0.5, z + 0.25]} rotation={[-0.25, 0, 0]}>
              <boxGeometry args={[0.36, 0.02, 0.24]} />
              <meshStandardMaterial
                color={isActive ? "#52D6FF" : "#2D3348"}
                emissive={isActive ? "#52D6FF" : "#000000"}
                emissiveIntensity={isActive ? 0.35 : 0}
              />
            </mesh>
            {/* Water glass */}
            <mesh position={[x + 0.22, 0.52, z + 0.28]}>
              <cylinderGeometry args={[0.04, 0.035, 0.11, 8]} />
              <meshStandardMaterial color="#A6D8F5" transparent opacity={0.45} roughness={0.1} />
            </mesh>
            {/* Active nameplate glow */}
            <mesh position={[x, 0.51, z + 0.62]}>
              <boxGeometry args={[0.64, 0.12, 0.04]} />
              <meshStandardMaterial
                color={isActive ? "#7957FF" : "#23283B"}
                emissive={isActive ? "#7957FF" : "#10131D"}
                emissiveIntensity={isActive ? 0.8 : 0.1}
              />
            </mesh>
            <AudienceCharacter
              config={{
                id: 900 + idx,
                x,
                y: 0,
                z,
                rotY: Math.atan2(-x, -z) * 0.25,
                shirt: SHIRT_PALETTE[(idx + 1) % SHIRT_PALETTE.length]!,
                hair: HAIR_PALETTE[idx % HAIR_PALETTE.length]!,
                skin: SKIN_PALETTE[idx % SKIN_PALETTE.length]!,
                hairStyle: idx % 2 === 0 ? "short" : "parted",
                hasGlasses: idx % 2 === 1,
                hasNotebook: true,
                seed: seededHash(idx, 9),
              }}
              personality={personality}
              handRaised={isActive}
              reducedMotion={reducedMotion}
            />
          </group>
        );
      })}
    </group>
  );
}
