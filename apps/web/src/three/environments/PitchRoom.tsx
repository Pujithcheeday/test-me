"use client";

import React from "react";
import { JuryPanel3D } from "../jury/JuryPanel3D";
import type { AudiencePersonality } from "../characters/AudienceCharacter";
import type { TimingBand } from "@/lib/clock";

const BAND_HEX: Record<TimingBand, string> = {
  pre_green: "#52D6FF",
  green: "#56E6AD",
  amber: "#FFAF45",
  red: "#FF647C",
};

export function PitchRoomEnvironment({
  juryCount = 4,
  timingBand = "pre_green",
  brightness = 1,
  personality = "neutral",
  activeJuryIndex = null,
  reducedMotion = false,
}: {
  juryCount?: number;
  timingBand?: TimingBand;
  brightness?: number;
  personality?: AudiencePersonality;
  activeJuryIndex?: number | null;
  reducedMotion?: boolean;
}) {
  const signalColor = BAND_HEX[timingBand];

  return (
    <group>
      <ambientLight intensity={0.55 * brightness} color="#EEF3FF" />
      <directionalLight position={[4, 6, 3]} intensity={0.9 * brightness} color="#FFFFFF" />
      <pointLight position={[0, 3.2, -2.5]} intensity={1.4 * brightness} color={signalColor} />

      {/* Modern slate corporate floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -3.5]}>
        <planeGeometry args={[14, 12]} />
        <meshStandardMaterial color="#151926" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* Glass skyline backdrop wall */}
      <mesh position={[0, 2.5, -7.8]}>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial
          color="#0E1525"
          emissive="#1C2E4A"
          emissiveIntensity={0.35}
          roughness={0.2}
          metalness={0.4}
        />
      </mesh>

      {/* Window mullions */}
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <mesh key={x} position={[x, 2.5, -7.72]}>
          <boxGeometry args={[0.12, 6, 0.12]} />
          <meshStandardMaterial color="#10131D" />
        </mesh>
      ))}

      {/* Wall pitch display & countdown indicator */}
      <mesh position={[0, 2.7, -7.6]}>
        <boxGeometry args={[4.4, 1.9, 0.08]} />
        <meshStandardMaterial color="#171B27" emissive="#52D6FF" emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 1.55, -7.55]}>
        <boxGeometry args={[2.0, 0.14, 0.08]} />
        <meshStandardMaterial color={signalColor} emissive={signalColor} emissiveIntensity={0.9} />
      </mesh>

      <JuryPanel3D
        count={Math.max(3, Math.min(5, juryCount))}
        z={-3.1}
        activeJuryIndex={activeJuryIndex}
        personality={personality}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}
