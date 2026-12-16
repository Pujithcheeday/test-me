"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { StageViewportProps } from "./StageViewport";
import type { TimingBand } from "@/lib/clock";
import { resolveQualitySpec } from "@/three/performance/AdaptiveQuality";
import { AuditoriumEnvironment } from "@/three/environments/Auditorium";
import { MeetingRoomEnvironment } from "@/three/environments/MeetingRoom";
import { PitchRoomEnvironment } from "@/three/environments/PitchRoom";
import type { AudiencePersonality } from "@/three/characters/AudienceCharacter";

const BAND_HEX: Record<TimingBand, string> = {
  pre_green: "#7957FF",
  green: "#56E6AD",
  amber: "#FFAF45",
  red: "#FF647C",
};

function CameraRig({
  eyeLevel,
  cursorParallax,
  reducedMotion,
}: {
  eyeLevel: number;
  cursorParallax: boolean;
  reducedMotion: boolean;
}) {
  const target = useMemo(() => new THREE.Vector3(0, 1.25, -4), []);

  useFrame(({ camera, pointer }) => {
    if (cursorParallax && !reducedMotion) {
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.45, 0.05);
      camera.position.y = THREE.MathUtils.lerp(
        camera.position.y,
        eyeLevel + pointer.y * 0.18,
        0.05
      );
      camera.lookAt(target);
    }
  });

  return null;
}

export default function ThreeStageCanvas({
  venue,
  roomMode,
  audiencePreset,
  timingBand = "pre_green",
  raisedHandSeat = null,
  qualityTier = "auto",
  audienceCount,
  juryCount,
  brightness = 1,
  spotlightIntensity = 1.2,
  eyeLevel = 1.5,
  allowOrbit = false,
  cursorParallax = false,
  personality,
  behavior = "listen",
  activeJuryIndex = null,
  reducedMotion = false,
  fpsDegraded = false,
}: StageViewportProps & { fpsDegraded?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const quality = useMemo(
    () => resolveQualitySpec(qualityTier, fpsDegraded),
    [qualityTier, fpsDegraded]
  );

  const mappedPersonality: AudiencePersonality = useMemo(() => {
    if (personality) return personality;
    if (audiencePreset === "calm") return "supportive";
    if (audiencePreset === "challenging") return "challenging";
    return "neutral";
  }, [personality, audiencePreset]);

  const resolvedAudienceCount = useMemo(() => {
    if (roomMode === "mirror") return 0;
    if (typeof audienceCount === "number") return audienceCount;
    if (venue === "meeting_room") return 12;
    if (venue === "boardroom") return 8;
    return 40;
  }, [roomMode, audienceCount, venue]);

  const bandColor = BAND_HEX[timingBand];

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-2xl border bg-[#080A10]"
      style={{ borderColor: `${bandColor}55` }}
    >
      <Canvas
        shadows={quality.shadows}
        dpr={quality.dpr}
        camera={{ position: [0, eyeLevel, 1.85], fov: 52, near: 0.1, far: 45 }}
        gl={{ antialias: quality.antialias, powerPreference: "default" }}
      >
        <color attach="background" args={["#080A10"]} />
        <fog attach="fog" args={["#080A10", 9, 25]} />

        {!allowOrbit && (
          <CameraRig
            eyeLevel={eyeLevel}
            cursorParallax={cursorParallax}
            reducedMotion={reducedMotion}
          />
        )}

        {allowOrbit && (
          <OrbitControls
            enablePan={false}
            minDistance={1.5}
            maxDistance={12}
            minPolarAngle={Math.PI * 0.25}
            maxPolarAngle={Math.PI * 0.56}
            target={[0, 1.1, -3.8]}
          />
        )}

        {roomMode === "mirror" ? (
          <>
            <ambientLight intensity={0.7 * brightness} />
            <spotLight position={[0, 4.5, 1]} angle={0.6} intensity={22 * spotlightIntensity} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -2]}>
              <planeGeometry args={[14, 12]} />
              <meshStandardMaterial color="#171B27" roughness={0.5} />
            </mesh>
            <mesh position={[0, 1.5, -3.2]}>
              <boxGeometry args={[3.8, 2.2, 0.08]} />
              <meshStandardMaterial
                color="#10131D"
                emissive="#7957FF"
                emissiveIntensity={0.22}
              />
            </mesh>
          </>
        ) : venue === "boardroom" ? (
          <PitchRoomEnvironment
            juryCount={juryCount ?? 4}
            timingBand={timingBand}
            brightness={brightness}
            personality={mappedPersonality}
            activeJuryIndex={activeJuryIndex}
            reducedMotion={reducedMotion}
          />
        ) : venue === "meeting_room" ? (
          <MeetingRoomEnvironment
            audienceCount={resolvedAudienceCount}
            timingBand={timingBand}
            brightness={brightness}
            personality={mappedPersonality}
            behavior={behavior}
            raisedHandSeat={raisedHandSeat}
            quality={quality}
            reducedMotion={reducedMotion}
          />
        ) : (
          <AuditoriumEnvironment
            audienceCount={resolvedAudienceCount}
            juryCount={juryCount ?? (roomMode === "jury" ? 4 : 0)}
            hasJury={roomMode === "jury"}
            timingBand={timingBand}
            brightness={brightness}
            spotlightIntensity={spotlightIntensity}
            personality={mappedPersonality}
            behavior={behavior}
            raisedHandSeat={raisedHandSeat}
            activeJuryIndex={activeJuryIndex}
            quality={quality}
            reducedMotion={reducedMotion}
          />
        )}
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-[#F8F9FC]/12 bg-[#080A10]/85 px-3 py-1 text-xs text-[#A6AABD]">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: bandColor }}
        />
        <span className="capitalize text-[#F8F9FC]">
          {venue === "auditorium"
            ? "Grand Auditorium"
            : venue === "boardroom"
              ? "Investor Pitch Room"
              : "Toastmasters Club"}
        </span>
        <span aria-hidden="true">·</span>
        <span>{roomMode === "mirror" ? "Personal Mirror" : `${resolvedAudienceCount} simulated seats`}</span>
        {allowOrbit && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#52D6FF]">Drag to orbit</span>
          </>
        )}
      </div>
    </div>
  );
}
