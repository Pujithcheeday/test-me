"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw, Save, Sliders } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAppSettings } from "@/components/SettingsProvider";
import { StageViewport } from "@/components/StageViewport";
import { PageReveal } from "@/components/animations/MotionPrimitives";
import { SurfaceCard } from "@/components/ui/SurfaceCard";
import {
  loadStagePresets,
  saveStagePreset,
  type StagePresetRecord,
} from "@/lib/academy-storage";
import type { RoomMode, VenueType } from "@/lib/types";
import type { AudiencePersonality } from "@/three/characters/AudienceCharacter";

interface StageCatalogEntry {
  id: string;
  name: string;
  venue: VenueType;
  roomMode: RoomMode;
  audienceLabel: string;
  experience: string;
  defaultAudience: number;
  defaultJury: number;
  ready: boolean;
}

const STAGES: StageCatalogEntry[] = [
  {
    id: "mirror",
    name: "Personal Mirror",
    venue: "meeting_room",
    roomMode: "mirror",
    audienceLabel: "0 seats",
    experience: "Focused private rehearsal & framing check",
    defaultAudience: 0,
    defaultJury: 0,
    ready: true,
  },
  {
    id: "toastmasters",
    name: "Toastmasters Club",
    venue: "meeting_room",
    roomMode: "audience",
    audienceLabel: "15–40 seats",
    experience: "Friendly club meeting with lectern & timing light",
    defaultAudience: 18,
    defaultJury: 0,
    ready: true,
  },
  {
    id: "pitch_room",
    name: "Investor Pitch Room",
    venue: "boardroom",
    roomMode: "jury",
    audienceLabel: "3–8 seats",
    experience: "Corporate glass boardroom with interactive jury",
    defaultAudience: 5,
    defaultJury: 4,
    ready: true,
  },
  {
    id: "grand_auditorium",
    name: "Grand Auditorium",
    venue: "auditorium",
    roomMode: "audience",
    audienceLabel: "40–120 seats",
    experience: "Tiered curved seating, balcony, spotlights & screen",
    defaultAudience: 48,
    defaultJury: 0,
    ready: true,
  },
  {
    id: "competition_stage",
    name: "Competition Stage",
    venue: "auditorium",
    roomMode: "jury",
    audienceLabel: "50–120 seats + jury",
    experience: "High-pressure contest stage with front judges",
    defaultAudience: 60,
    defaultJury: 5,
    ready: true,
  },
];

export default function StagesPage() {
  const { prefs } = useAppSettings();
  const [selectedId, setSelectedId] = useState("grand_auditorium");
  const [audienceCount, setAudienceCount] = useState(48);
  const [juryCount, setJuryCount] = useState(0);
  const [brightness, setBrightness] = useState(1.0);
  const [spotlight, setSpotlight] = useState(1.2);
  const [eyeLevel, setEyeLevel] = useState(1.5);
  const [personality, setPersonality] = useState<AudiencePersonality>("neutral");
  const [presets, setPresets] = useState<StagePresetRecord[]>([]);
  const [presetName, setPresetName] = useState("");

  useEffect(() => {
    setPresets(loadStagePresets());
  }, []);

  const currentStage = STAGES.find((s) => s.id === selectedId) ?? STAGES[3]!;

  const selectStage = (stage: StageCatalogEntry) => {
    setSelectedId(stage.id);
    setAudienceCount(stage.defaultAudience);
    setJuryCount(stage.defaultJury);
  };

  const handleReset = () => {
    setAudienceCount(currentStage.defaultAudience);
    setJuryCount(currentStage.defaultJury);
    setBrightness(1.0);
    setSpotlight(1.2);
    setEyeLevel(1.5);
    setPersonality("neutral");
  };

  const handleSavePreset = () => {
    const label = presetName.trim() || `${currentStage.name} (${audienceCount})`;
    const next = saveStagePreset({
      id: `preset-${Date.now()}`,
      name: label,
      venue: currentStage.venue,
      audienceCount,
      juryCount,
      brightness,
      spotlightIntensity: spotlight,
      personality,
    });
    setPresets(next);
    setPresetName("");
  };

  return (
    <AppShell>
      <PageReveal className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">
              Virtual Stage Studio
            </h1>
            <p className="mt-1 text-sm text-[#A6AABD]">
              Orbit and inspect environments, tune lighting and audience behavior, then step onto
              your chosen stage.
            </p>
          </div>
          <Link
            href={`/practice?venue=${currentStage.venue}&room=${currentStage.roomMode}`}
            className="tm-btn-interactive inline-flex items-center gap-2 rounded-xl bg-[#7957FF] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Enter this stage
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Interactive 3-Column Stage Studio */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Environment Selector */}
          <SurfaceCard className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A6AABD]">
              Environments
            </h2>
            <div className="space-y-2">
              {STAGES.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => selectStage(stage)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    stage.id === selectedId
                      ? "border-[#7957FF] bg-[#7957FF]/18 text-white"
                      : "border-[#F8F9FC]/10 bg-[#10131D] text-[#A6AABD] hover:text-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{stage.name}</span>
                    <span className="text-[10px] text-[#52D6FF]">{stage.audienceLabel}</span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-80">{stage.experience}</p>
                </button>
              ))}
            </div>
          </SurfaceCard>

          {/* Center: Interactive 3D Stage Preview */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="aspect-[16/10] w-full min-h-[320px]">
              <StageViewport
                venue={currentStage.venue}
                roomMode={currentStage.roomMode}
                audiencePreset="neutral"
                audienceCount={audienceCount}
                juryCount={juryCount}
                brightness={brightness}
                spotlightIntensity={spotlight}
                eyeLevel={eyeLevel}
                personality={personality}
                allowOrbit
                qualityTier={prefs.qualityTier}
                reducedMotion={prefs.reducedMotion}
              />
            </div>
            <p className="text-xs text-[#A6AABD]">
              Drag inside the 3D viewport to orbit seating and lighting. Camera locks to steady
              eye level once speaking starts.
            </p>
          </div>

          {/* Right: Lighting, Audience & Jury Controls */}
          <SurfaceCard className="lg:col-span-3 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A6AABD]">
                <Sliders className="h-3.5 w-3.5" />
                Stage Controls
              </h2>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[11px] text-[#52D6FF] hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Restore defaults
              </button>
            </div>

            <label className="block text-xs">
              <span className="flex justify-between text-[#F8F9FC]">
                <span>Audience size</span>
                <span className="tabular-counter text-[#B59BFF]">{audienceCount}</span>
              </span>
              <input
                type="range"
                min={0}
                max={120}
                value={audienceCount}
                onChange={(e) => setAudienceCount(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#7957FF]"
              />
            </label>

            <label className="block text-xs">
              <span className="flex justify-between text-[#F8F9FC]">
                <span>Jury members</span>
                <span className="tabular-counter text-[#B59BFF]">{juryCount}</span>
              </span>
              <input
                type="range"
                min={0}
                max={5}
                value={juryCount}
                onChange={(e) => setJuryCount(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#7957FF]"
              />
            </label>

            <label className="block text-xs">
              <span className="flex justify-between text-[#F8F9FC]">
                <span>Room brightness</span>
                <span className="tabular-counter text-[#B59BFF]">{brightness.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.1}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#7957FF]"
              />
            </label>

            <label className="block text-xs">
              <span className="flex justify-between text-[#F8F9FC]">
                <span>Spotlight intensity</span>
                <span className="tabular-counter text-[#B59BFF]">{spotlight.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={spotlight}
                onChange={(e) => setSpotlight(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#7957FF]"
              />
            </label>

            <label className="block text-xs">
              <span className="flex justify-between text-[#F8F9FC]">
                <span>Eye level (m)</span>
                <span className="tabular-counter text-[#B59BFF]">{eyeLevel.toFixed(2)}m</span>
              </span>
              <input
                type="range"
                min={1.2}
                max={1.85}
                step={0.05}
                value={eyeLevel}
                onChange={(e) => setEyeLevel(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#7957FF]"
              />
            </label>

            <label className="block text-xs">
              <span className="text-[#F8F9FC]">Audience behavior (simulated)</span>
              <select
                aria-label="Audience behavior preset"
                value={personality}
                onChange={(e) => setPersonality(e.target.value as AudiencePersonality)}
                className="mt-1 w-full rounded-xl border border-[#F8F9FC]/15 bg-[#10131D] px-3 py-2 text-xs text-white"
              >
                <option value="supportive">Supportive</option>
                <option value="neutral">Neutral</option>
                <option value="challenging">Challenging</option>
                <option value="distracted">Distracted (recovery practice)</option>
              </select>
            </label>

            <div className="border-t border-[#F8F9FC]/10 pt-3 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="flex-1 rounded-xl border border-[#F8F9FC]/15 bg-[#10131D] px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={handleSavePreset}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#202536] px-3 py-1.5 text-xs font-semibold text-[#56E6AD] hover:bg-[#2B3147]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>

              {presets.length > 0 && (
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setAudienceCount(p.audienceCount);
                        setJuryCount(p.juryCount);
                        setBrightness(p.brightness);
                        setSpotlight(p.spotlightIntensity);
                        setPersonality(p.personality as AudiencePersonality);
                      }}
                      className="block w-full truncate rounded-lg bg-[#10131D] px-2.5 py-1 text-left text-[11px] text-[#A6AABD] hover:text-white"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </SurfaceCard>
        </div>
      </PageReveal>
    </AppShell>
  );
}
