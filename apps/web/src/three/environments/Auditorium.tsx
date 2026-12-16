"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  AudienceCharacter,
  HAIR_PALETTE,
  SHIRT_PALETTE,
  SKIN_PALETTE,
  seededHash,
  type AudienceBehavior,
  type AudiencePersonality,
  type CharacterConfig,
} from "../characters/AudienceCharacter";
import { JuryPanel3D } from "../jury/JuryPanel3D";
import type { QualitySpec } from "../performance/AdaptiveQuality";
import type { TimingBand } from "@/lib/clock";

const BAND_LIGHT: Record<TimingBand, string> = {
  pre_green: "#7957FF",
  green: "#56E6AD",
  amber: "#FFAF45",
  red: "#FF647C",
};

function DustParticles({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const pointsRef = useRef<THREE.Points | null>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (seededHash(i, 1) - 0.5) * 14;
      arr[i * 3 + 1] = 0.6 + seededHash(i, 2) * 4.5;
      arr[i * 3 + 2] = -1.5 - seededHash(i, 3) * 10;
    }
    return arr;
  }, [count]);

  useFrame(({ clock }) => {
    if (reducedMotion || !pointsRef.current) return;
    pointsRef.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.08) * 0.04;
    pointsRef.current.position.y = Math.sin(clock.getElapsedTime() * 0.25) * 0.08;
  });

  if (count <= 0) return null;
  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color="#F5C879"
        size={0.035}
        transparent
        opacity={0.42}
        sizeAttenuation
      />
    </points>
  );
}

export function AuditoriumEnvironment({
  audienceCount = 40,
  juryCount = 0,
  hasJury = false,
  timingBand = "pre_green",
  brightness = 1,
  spotlightIntensity = 1.2,
  personality = "neutral",
  behavior = "listen",
  raisedHandSeat = null,
  activeJuryIndex = null,
  quality,
  reducedMotion = false,
}: {
  audienceCount?: number;
  juryCount?: number;
  hasJury?: boolean;
  timingBand?: TimingBand;
  brightness?: number;
  spotlightIntensity?: number;
  personality?: AudiencePersonality;
  behavior?: AudienceBehavior;
  raisedHandSeat?: number | null;
  activeJuryIndex?: number | null;
  quality: QualitySpec;
  reducedMotion?: boolean;
}) {
  const chairMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const accentColor = BAND_LIGHT[timingBand];

  const effectiveCount = Math.min(audienceCount, quality.maxAudience);

  const seats = useMemo<CharacterConfig[]>(() => {
    const items: CharacterConfig[] = [];
    const tiers = [
      { maxSeats: 10, y: 0.05, z: -4.2, spread: 8.2 },
      { maxSeats: 12, y: 0.5, z: -6.1, spread: 9.6 },
      { maxSeats: 14, y: 0.95, z: -8.0, spread: 11.0 },
      { maxSeats: 16, y: 1.4, z: -9.9, spread: 12.4 },
      { maxSeats: 18, y: 3.1, z: -11.6, spread: 13.0 }, // balcony row
    ];

    let id = 0;
    for (const tier of tiers) {
      if (id >= effectiveCount) break;
      const take = Math.min(tier.maxSeats, effectiveCount - id);
      const half = take / 2;
      for (let c = 0; c < take; c++) {
        const aisleGap = c < half ? -0.55 : 0.55;
        const norm = take === 1 ? 0 : (c / (take - 1)) * 2 - 1;
        const x = norm * (tier.spread / 2) + aisleGap;
        const z = tier.z - Math.abs(norm) * 0.65;
        items.push({
          id,
          x,
          y: tier.y,
          z,
          rotY: Math.atan2(-x, -z) * 0.42,
          shirt: SHIRT_PALETTE[id % SHIRT_PALETTE.length]!,
          hair: HAIR_PALETTE[id % HAIR_PALETTE.length]!,
          skin: SKIN_PALETTE[id % SKIN_PALETTE.length]!,
          hairStyle: id % 3 === 0 ? "bun" : id % 2 === 0 ? "parted" : "short",
          hasGlasses: id % 4 === 0,
          hasNotebook: id % 3 === 1,
          seed: seededHash(id, 7),
        });
        id += 1;
      }
    }
    return items;
  }, [effectiveCount]);

  useEffect(() => {
    const mesh = chairMeshRef.current;
    if (!mesh) return;
    seats.forEach((s, idx) => {
      dummy.position.set(s.x, s.y + 0.36, s.z - 0.16);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [seats, dummy]);

  // Render full articulated characters for front 40 seats; simplified heads/torsos beyond
  const detailedSeats = seats.slice(0, 42);

  return (
    <group>
      <ambientLight intensity={0.45 * brightness} color="#EDEFFF" />
      <directionalLight
        position={[3, 7, 4]}
        intensity={0.75 * brightness}
        color="#FFF3DF"
        castShadow={quality.shadows}
      />
      <spotLight
        position={[0, 5.4, 0.2]}
        angle={0.58}
        penumbra={0.65}
        intensity={spotlightIntensity * 18}
        color="#FFF5E4"
        castShadow={quality.shadows}
      />
      <pointLight position={[0, 3.6, -4.5]} intensity={1.6 * brightness} color={accentColor} distance={18} />

      {/* Realistic wooden stage floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0.3]} receiveShadow>
        <planeGeometry args={[18, 5.2]} />
        <meshStandardMaterial color="#36241C" roughness={0.42} metalness={0.08} />
      </mesh>
      {/* Auditorium sloped floor */}
      <mesh rotation={[-Math.PI / 2 + 0.08, 0, 0]} position={[0, 0.35, -7.2]} receiveShadow>
        <planeGeometry args={[22, 14]} />
        <meshStandardMaterial color="#10131D" roughness={0.92} />
      </mesh>

      {/* Rear auditorium wall & balcony fascia */}
      <mesh position={[0, 3.6, -13.4]}>
        <planeGeometry args={[24, 10]} />
        <meshStandardMaterial color="#121623" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.85, -11.3]}>
        <boxGeometry args={[15, 0.35, 2.6]} />
        <meshStandardMaterial color="#171B27" roughness={0.85} />
      </mesh>

      {/* Acoustic side wall panels & warm sconces */}
      {[-7.2, 7.2].map((x) => (
        <group key={x}>
          <mesh position={[x, 3, -7]}>
            <boxGeometry args={[0.3, 7, 15]} />
            <meshStandardMaterial color="#131722" roughness={0.9} />
          </mesh>
          {[-3.5, -6.5, -9.5].map((z) => (
            <mesh key={z} position={[x > 0 ? x - 0.22 : x + 0.22, 2.3, z]}>
              <boxGeometry args={[0.12, 0.45, 0.14]} />
              <meshStandardMaterial color="#F5C879" emissive="#F5C879" emissiveIntensity={0.65} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Proscenium curtains */}
      <mesh position={[-6.4, 2.8, 0.8]}>
        <boxGeometry args={[1.4, 6.2, 0.4]} />
        <meshStandardMaterial color="#23162D" roughness={0.92} />
      </mesh>
      <mesh position={[6.4, 2.8, 0.8]}>
        <boxGeometry args={[1.4, 6.2, 0.4]} />
        <meshStandardMaterial color="#23162D" roughness={0.92} />
      </mesh>

      {/* Standing stage microphone in front of speaker */}
      <group position={[0.42, 0, 0.55]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 0.04, 16]} />
          <meshStandardMaterial color="#202536" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.015, 0.018, 1.2, 8]} />
          <meshStandardMaterial color="#A6AABD" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.24, 0]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#52D6FF" emissive="#52D6FF" emissiveIntensity={0.25} />
        </mesh>
      </group>

      {/* Presentation screen & digital timer strip */}
      <group position={[0, 3.9, -12.6]}>
        <mesh>
          <planeGeometry args={[7.4, 2.6]} />
          <meshStandardMaterial color="#171B27" emissive="#7957FF" emissiveIntensity={0.14} />
        </mesh>
        <mesh position={[0, -1.5, 0.1]}>
          <boxGeometry args={[2.2, 0.18, 0.08]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* Ceiling light baffles */}
      {[-2.8, -5.6, -8.4].map((z) => (
        <mesh key={z} position={[0, 5.1, z]}>
          <boxGeometry args={[14, 0.14, 0.48]} />
          <meshStandardMaterial color="#1D2233" roughness={0.8} />
        </mesh>
      ))}

      {hasJury && (
        <JuryPanel3D
          count={juryCount || 4}
          z={-2.6}
          activeJuryIndex={activeJuryIndex}
          personality={personality}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Instanced chairs */}
      {seats.length > 0 && (
        <instancedMesh ref={chairMeshRef} args={[undefined, undefined, seats.length]}>
          <boxGeometry args={[0.58, 0.72, 0.44]} />
          <meshStandardMaterial color="#1B2030" roughness={0.85} />
        </instancedMesh>
      )}

      {detailedSeats.map((seat) => (
        <AudienceCharacter
          key={seat.id}
          config={seat}
          personality={personality}
          behavior={behavior}
          handRaised={raisedHandSeat === seat.id}
          reducedMotion={reducedMotion}
        />
      ))}

      <DustParticles count={quality.particleCount} reducedMotion={reducedMotion} />
    </group>
  );
}
