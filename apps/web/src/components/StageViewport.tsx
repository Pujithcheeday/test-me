"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TheatreStageSvg } from "@/components/TheatreStageSvg";
import type { TimingBand } from "@/lib/clock";
import type { AudiencePreset, RoomMode, VenueType } from "@/lib/types";
import type {
  AudienceBehavior,
  AudiencePersonality,
} from "@/three/characters/AudienceCharacter";

export interface StageViewportProps {
  venue: VenueType;
  roomMode: RoomMode;
  audiencePreset: AudiencePreset;
  timingBand?: TimingBand;
  distractionsEnabled?: boolean;
  raisedHandSeat?: number | null;
  elapsedSec?: number;
  animateHorizon?: boolean;
  qualityTier?: "auto" | "60fps" | "30fps" | "svg_only";
  audienceCount?: number;
  juryCount?: number;
  brightness?: number;
  spotlightIntensity?: number;
  eyeLevel?: number;
  allowOrbit?: boolean;
  cursorParallax?: boolean;
  personality?: AudiencePersonality;
  behavior?: AudienceBehavior;
  activeJuryIndex?: number | null;
  reducedMotion?: boolean;
}

function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

const LazyR3FStage = dynamic(() => import("./ThreeStageCanvas"), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full rounded-2xl bg-[#080A10] flex items-center justify-center text-xs text-[#A6AABD]">
      Loading 3D theatre stage...
    </div>
  ),
});

export function StageViewport(props: StageViewportProps) {
  const [webglReady, setWebglReady] = useState<boolean>(false);
  const [fpsDegraded, setFpsDegraded] = useState<boolean>(false);
  const frameDropsRef = useRef(0);

  useEffect(() => {
    setWebglReady(detectWebGL());
  }, []);

  useEffect(() => {
    if (!webglReady || props.qualityTier === "svg_only") return;
    let last = performance.now();
    let raf = 0;
    const check = (now: number) => {
      const dt = now - last;
      last = now;
      if (dt > 90) {
        frameDropsRef.current += 1;
        if (frameDropsRef.current > 24) {
          setFpsDegraded(true);
          return;
        }
      }
      raf = requestAnimationFrame(check);
    };
    raf = requestAnimationFrame(check);
    return () => cancelAnimationFrame(raf);
  }, [webglReady, props.qualityTier]);

  const useSvg = useMemo(() => {
    return props.qualityTier === "svg_only" || !webglReady || fpsDegraded;
  }, [props.qualityTier, webglReady, fpsDegraded]);

  if (useSvg) {
    return (
      <TheatreStageSvg
        venue={props.venue}
        roomMode={props.roomMode}
        audiencePreset={props.audiencePreset}
        timingBand={props.timingBand}
        distractionsEnabled={props.distractionsEnabled}
        raisedHandSeat={props.raisedHandSeat}
        elapsedSec={props.elapsedSec}
        animateHorizon={props.animateHorizon}
      />
    );
  }

  return <LazyR3FStage {...props} fpsDegraded={fpsDegraded} />;
}
