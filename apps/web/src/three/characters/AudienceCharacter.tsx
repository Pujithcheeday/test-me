"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type AudiencePersonality = "supportive" | "neutral" | "challenging" | "distracted";
export type AudienceBehavior = "listen" | "applause" | "question";

export interface CharacterConfig {
  id: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  shirt: string;
  hair: string;
  skin: string;
  hairStyle: "short" | "bun" | "parted";
  hasGlasses: boolean;
  hasNotebook: boolean;
  seed: number;
}

export const SHIRT_PALETTE = [
  "#7957FF",
  "#383E56",
  "#52D6FF",
  "#5B4B8A",
  "#47597E",
  "#8C6BB1",
  "#2F364B",
];

export const HAIR_PALETTE = ["#0D0F18", "#2B1E2E", "#4A3642", "#1B1D2A", "#614A3D"];
export const SKIN_PALETTE = ["#E3C8B8", "#C89F84", "#9E725A", "#D9C3B4"];

export function seededHash(index: number, salt: number): number {
  const h = ((index + 1) * 2654435761 + salt * 40503) >>> 0;
  return (h % 1000) / 1000;
}

export function AudienceCharacter({
  config,
  personality = "neutral",
  behavior = "listen",
  handRaised = false,
  reducedMotion = false,
}: {
  config: CharacterConfig;
  personality?: AudiencePersonality;
  behavior?: AudienceBehavior;
  handRaised?: boolean;
  reducedMotion?: boolean;
}) {
  const torsoRef = useRef<THREE.Group | null>(null);
  const headRef = useRef<THREE.Group | null>(null);
  const leftArmRef = useRef<THREE.Mesh | null>(null);
  const rightArmRef = useRef<THREE.Mesh | null>(null);
  const leftEyeRef = useRef<THREE.Mesh | null>(null);
  const rightEyeRef = useRef<THREE.Mesh | null>(null);

  const phase = useMemo(() => config.seed * 14.0, [config.seed]);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.getElapsedTime();

    // Natural breathing
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.52 + Math.sin(t * 1.4 + phase) * 0.008;
    }

    // Randomized blink cycle
    const blinkCycle = (t * 0.35 + config.seed * 5.7) % 1;
    const eyeScaleY = blinkCycle > 0.96 ? 0.12 : 1;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = eyeScaleY;
      rightEyeRef.current.scale.y = eyeScaleY;
    }

    // Head animation by personality
    if (headRef.current) {
      if (personality === "distracted") {
        headRef.current.rotation.y = Math.sin(t * 0.8 + phase) * 0.36;
        headRef.current.rotation.x = Math.sin(t * 1.1 + phase) * 0.12;
      } else if (personality === "challenging") {
        headRef.current.rotation.y = Math.sin(t * 0.45 + phase) * 0.08;
        headRef.current.rotation.x = -0.08 + Math.sin(t * 0.6 + phase) * 0.04;
      } else if (personality === "supportive") {
        const nod = Math.max(0, Math.sin(t * 1.6 + phase * 2)) * 0.12;
        headRef.current.rotation.x = nod;
        headRef.current.rotation.y = Math.sin(t * 0.55 + phase) * 0.1;
      } else {
        headRef.current.rotation.y = Math.sin(t * 0.6 + phase) * 0.12;
        headRef.current.rotation.x = Math.sin(t * 0.9 + phase) * 0.04;
      }
    }

    // Arms: hand raise, applause, or note-taking
    if (leftArmRef.current && rightArmRef.current) {
      if (behavior === "applause") {
        const clap = Math.sin(t * 11 + phase) * 0.18;
        leftArmRef.current.rotation.set(-0.9, 0, -0.35 + clap);
        rightArmRef.current.rotation.set(-0.9, 0, 0.35 - clap);
      } else if (handRaised) {
        rightArmRef.current.rotation.set(-0.3, 0, -2.35);
        leftArmRef.current.rotation.set(0.25, 0, 0.15);
      } else if (config.hasNotebook && Math.sin(t * 0.5 + phase) > 0.2) {
        rightArmRef.current.rotation.set(-0.65 + Math.sin(t * 4.2) * 0.05, 0, -0.25);
        leftArmRef.current.rotation.set(-0.5, 0, 0.2);
      } else {
        leftArmRef.current.rotation.set(0.25, 0, 0.14);
        rightArmRef.current.rotation.set(0.22, 0, -0.14);
      }
    }
  });

  return (
    <group position={[config.x, config.y, config.z]} rotation={[0, config.rotY, 0]}>
      <group ref={torsoRef} position={[0, 0.52, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.16, 0.2, 0.48, 10]} />
          <meshStandardMaterial color={config.shirt} roughness={0.72} />
        </mesh>
        <mesh ref={leftArmRef} position={[-0.21, 0.04, 0.06]}>
          <boxGeometry args={[0.085, 0.34, 0.085]} />
          <meshStandardMaterial color={config.shirt} roughness={0.75} />
        </mesh>
        <mesh ref={rightArmRef} position={[0.21, 0.06, 0.06]}>
          <boxGeometry args={[0.085, 0.34, 0.085]} />
          <meshStandardMaterial color={config.shirt} roughness={0.75} />
        </mesh>
      </group>

      {/* Articulated head */}
      <group ref={headRef} position={[0, 0.91, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color={config.skin} roughness={0.65} />
        </mesh>

        {/* Eyes */}
        <mesh ref={leftEyeRef} position={[-0.045, 0.02, 0.125]}>
          <sphereGeometry args={[0.015, 6, 6]} />
          <meshBasicMaterial color="#10131D" />
        </mesh>
        <mesh ref={rightEyeRef} position={[0.045, 0.02, 0.125]}>
          <sphereGeometry args={[0.015, 6, 6]} />
          <meshBasicMaterial color="#10131D" />
        </mesh>

        {/* Optional glasses */}
        {config.hasGlasses && (
          <mesh position={[0, 0.02, 0.135]}>
            <boxGeometry args={[0.15, 0.03, 0.01]} />
            <meshStandardMaterial color="#B59BFF" metalness={0.5} roughness={0.3} />
          </mesh>
        )}

        {/* Hair styles */}
        <mesh position={[0, 0.06, -0.02]}>
          <sphereGeometry
            args={[0.146, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]}
          />
          <meshStandardMaterial color={config.hair} roughness={0.9} />
        </mesh>
        {config.hairStyle === "bun" && (
          <mesh position={[0, 0.14, -0.1]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial color={config.hair} roughness={0.9} />
          </mesh>
        )}
      </group>
    </group>
  );
}
