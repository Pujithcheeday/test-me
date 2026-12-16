"use client";

import React, { useMemo } from "react";
import {
  AudienceCharacter,
  HAIR_PALETTE,
  SHIRT_PALETTE,
  SKIN_PALETTE,
  seededHash,
  type AudienceBehavior,
  type AudiencePersonality,
} from "../characters/AudienceCharacter";
import type { TimingBand } from "@/lib/clock";
import type { QualitySpec } from "../performance/AdaptiveQuality";

export function MeetingRoomEnvironment({
  audienceCount = 15,
  timingBand = "pre_green",
  brightness = 1,
  personality = "supportive",
  behavior = "listen",
  raisedHandSeat = null,
  quality,
  reducedMotion = false,
}: {
  audienceCount?: number;
  timingBand?: TimingBand;
  brightness?: number;
  personality?: AudiencePersonality;
  behavior?: AudienceBehavior;
  raisedHandSeat?: number | null;
  quality: QualitySpec;
  reducedMotion?: boolean;
}) {
  const count = Math.min(Math.max(3, audienceCount), Math.min(28, quality.maxAudience));

  const members = useMemo(() => {
    const items = [];
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 6);
      const col = i % 6;
      const norm = col - 2.5;
      const x = norm * 1.15 + (norm < 0 ? -0.3 : 0.3);
      const z = -3.2 - row * 1.5;
      items.push({
        id: i,
        x,
        y: 0,
        z,
        rotY: Math.atan2(-x, -z) * 0.35,
        shirt: SHIRT_PALETTE[i % SHIRT_PALETTE.length]!,
        hair: HAIR_PALETTE[i % HAIR_PALETTE.length]!,
        skin: SKIN_PALETTE[i % SKIN_PALETTE.length]!,
        hairStyle: (i % 3 === 0 ? "bun" : i % 2 === 0 ? "parted" : "short") as
          | "short"
          | "bun"
          | "parted",
        hasGlasses: i % 3 === 0,
        hasNotebook: i % 2 === 0,
        seed: seededHash(i, 11),
      });
    }
    return items;
  }, [count]);

  const activeLampColor =
    timingBand === "green"
      ? "#56E6AD"
      : timingBand === "amber"
        ? "#FFAF45"
        : timingBand === "red"
          ? "#FF647C"
          : "#2A3042";

  return (
    <group>
      <ambientLight intensity={0.6 * brightness} color="#F8F9FC" />
      <directionalLight position={[2, 6, 4]} intensity={0.85 * brightness} color="#FFF6E8" />

      {/* Club wooden floor & warm walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -4]}>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial color="#2C211C" roughness={0.55} />
      </mesh>
      <mesh position={[0, 2.8, -10.5]}>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial color="#171B27" roughness={0.9} />
      </mesh>

      {/* Lectern at front edge */}
      <group position={[-0.95, 0, 0.15]}>
        <mesh position={[0, 0.56, 0]}>
          <boxGeometry args={[0.58, 1.12, 0.42]} />
          <meshStandardMaterial color="#4A3224" roughness={0.65} />
        </mesh>
      </group>

      {/* Toastmasters-style physical timing lamp */}
      <group position={[2.6, 0, -2.5]}>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.04, 0.14, 1.3, 12]} />
          <meshStandardMaterial color="#202536" />
        </mesh>
        <mesh position={[0, 1.38, 0]}>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial
            color={activeLampColor}
            emissive={activeLampColor}
            emissiveIntensity={timingBand === "pre_green" ? 0.15 : 1.1}
          />
        </mesh>
      </group>

      {/* Meeting agenda board on rear wall */}
      <mesh position={[0, 2.3, -10.3]}>
        <boxGeometry args={[3.6, 1.8, 0.08]} />
        <meshStandardMaterial color="#202536" emissive="#7957FF" emissiveIntensity={0.08} />
      </mesh>

      {members.map((m) => (
        <group key={m.id}>
          <mesh position={[m.x, 0.36, m.z - 0.16]}>
            <boxGeometry args={[0.54, 0.72, 0.42]} />
            <meshStandardMaterial color="#1E2333" roughness={0.85} />
          </mesh>
          <AudienceCharacter
            config={m}
            personality={personality}
            behavior={behavior}
            handRaised={raisedHandSeat === m.id}
            reducedMotion={reducedMotion}
          />
        </group>
      ))}
    </group>
  );
}
