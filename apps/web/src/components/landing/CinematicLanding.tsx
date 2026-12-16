"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, LayoutDashboard, Mic, Play, Sparkles, Theater } from "lucide-react";
import { BrandWordmark } from "@/components/BrandWordmark";
import { useAppSettings } from "@/components/SettingsProvider";
import { StageViewport } from "@/components/StageViewport";
import { MagneticButton } from "@/components/animations/MotionPrimitives";
import { SpeechTimeline } from "@/visualizations/SpeechTimeline";
import { buildSampleAnalysis } from "@/lib/sample-rehearsal";
import type { RoomMode, VenueType } from "@/lib/types";

const SHOWCASE_STAGES: Array<{
  id: string;
  label: string;
  venue: VenueType;
  roomMode: RoomMode;
  count: number;
  note: string;
}> = [
  {
    id: "auditorium",
    label: "Grand Auditorium",
    venue: "auditorium",
    roomMode: "audience",
    count: 48,
    note: "Tiered curved seating, balcony, spotlights & presentation screen",
  },
  {
    id: "club",
    label: "Toastmasters Club",
    venue: "meeting_room",
    roomMode: "audience",
    count: 18,
    note: "Lectern, timing lamp & friendly club members",
  },
  {
    id: "pitch",
    label: "Investor Pitch Room",
    venue: "boardroom",
    roomMode: "jury",
    count: 5,
    note: "Glass boardroom & interactive 4-member jury table",
  },
  {
    id: "mirror",
    label: "Personal Mirror",
    venue: "meeting_room",
    roomMode: "mirror",
    count: 0,
    note: "Private framing & stage horizon without audience distraction",
  },
];

export function CinematicLanding() {
  const { prefs, savedFocus } = useAppSettings();
  const [introActive, setIntroActive] = useState(false);
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const heroOverlayRef = useRef<HTMLDivElement | null>(null);
  const storyRef = useRef<HTMLDivElement | null>(null);

  const sampleAnalysis = buildSampleAnalysis();
  const activeStage = SHOWCASE_STAGES[selectedStageIdx] ?? SHOWCASE_STAGES[0]!;

  // Run skippable 5s GSAP intro once per browser session (disabled when reducedMotion is on)
  useEffect(() => {
    if (prefs.reducedMotion || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (sessionStorage.getItem("tm_intro_seen") === "1") return;

    sessionStorage.setItem("tm_intro_seen", "1");
    setIntroActive(true);

    let ctx: { revert: () => void } | null = null;
    async function runIntro() {
      const gsap = (await import("gsap")).default;
      if (!heroOverlayRef.current) return;
      ctx = gsap.context(() => {
        gsap.fromTo(
          ".hero-stagger",
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.9,
            stagger: 0.25,
            delay: 0.6,
            ease: "power3.out",
            onComplete: () => setIntroActive(false),
          }
        );
      }, heroOverlayRef);
    }
    void runIntro();

    const safetyTimer = setTimeout(() => setIntroActive(false), 5000);
    return () => {
      clearTimeout(safetyTimer);
      ctx?.revert();
    };
  }, [prefs.reducedMotion]);

  // Scroll-driven section reveals via GSAP ScrollTrigger
  useEffect(() => {
    if (prefs.reducedMotion || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let ctx: { revert: () => void } | null = null;
    async function initScroll() {
      const gsap = (await import("gsap")).default;
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      gsap.registerPlugin(ScrollTrigger);
      if (!storyRef.current) return;
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>(".story-band").forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0, y: 24 },
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: "power2.out",
              scrollTrigger: {
                trigger: el,
                start: "top 82%",
                once: true,
              },
            }
          );
        });
      }, storyRef);
    }
    void initScroll();
    return () => ctx?.revert();
  }, [prefs.reducedMotion]);

  return (
    <div className="min-h-screen bg-[#080A10] text-[#F8F9FC]">
      {/* Top floating navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#F8F9FC]/10 bg-[#080A10]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" aria-label="test-me home">
            <BrandWordmark />
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[#A6AABD] hover:bg-[#171B27] hover:text-white"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <Link
              href="/stages"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[#A6AABD] hover:bg-[#171B27] hover:text-white"
            >
              <Theater className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Stages</span>
            </Link>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[#A6AABD] hover:bg-[#171B27] hover:text-white"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Analytics</span>
            </Link>
            <Link
              href="/practice"
              className="tm-btn-interactive rounded-xl bg-[#7957FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#6A45F5]"
            >
              Practice
            </Link>
          </nav>
        </div>
      </header>

      {/* Full-screen Cinematic 3D Auditorium Hero */}
      <section className="relative min-h-[84vh] w-full overflow-hidden border-b border-[#F8F9FC]/10">
        <div className="absolute inset-0">
          <StageViewport
            venue="auditorium"
            roomMode="audience"
            audiencePreset="neutral"
            audienceCount={48}
            qualityTier={prefs.qualityTier}
            reducedMotion={prefs.reducedMotion}
            cursorParallax
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A10] via-[#080A10]/45 to-[#080A10]/30" />
        </div>

        <div
          ref={heroOverlayRef}
          className="relative z-10 mx-auto flex min-h-[84vh] max-w-7xl flex-col justify-end px-4 pb-12 pt-16 sm:px-6"
        >
          <div className="max-w-2xl space-y-5">
            <div className="hero-stagger inline-flex items-center gap-2 rounded-full border border-[#52D6FF]/35 bg-[#10131D]/85 px-3.5 py-1 text-xs font-medium text-[#52D6FF]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Virtual Speaking Academy · Local-first &amp; Ephemeral</span>
            </div>

            <h1 className="hero-stagger font-display text-4xl font-semibold tracking-tight text-white sm:text-6xl">
              Own the stage.{" "}
              <span className="font-serif-editorial italic font-normal text-[#B59BFF]">
                Before you step onto it.
              </span>
            </h1>

            <p className="hero-stagger text-base leading-relaxed text-[#A6AABD] sm:text-lg">
              Practise your speech, face an intelligent audience, receive personalized
              evaluations and become a better speaker with every rehearsal.
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-3 pt-1">
              <Link href="/practice">
                <MagneticButton className="inline-flex items-center gap-2 rounded-2xl bg-[#7957FF] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_-6px_rgba(121,87,255,0.7)] hover:bg-[#6A45F5]">
                  <Mic className="h-4 w-4" />
                  Enter the Stage
                  <ArrowRight className="h-4 w-4" />
                </MagneticButton>
              </Link>

              <Link
                href="/practice?sample=1"
                className="tm-btn-interactive inline-flex items-center gap-2 rounded-2xl border border-[#F8F9FC]/20 bg-[#171B27]/90 px-5 py-3.5 text-sm font-medium text-[#F8F9FC] hover:bg-[#202536]"
              >
                <Play className="h-4 w-4 text-[#56E6AD]" />
                Explore Demo
              </Link>

              {introActive && (
                <button
                  type="button"
                  onClick={() => setIntroActive(false)}
                  className="rounded-xl px-3 py-2 text-xs text-[#A6AABD] hover:text-white"
                >
                  Skip intro
                </button>
              )}
            </div>

            {savedFocus && (
              <div className="hero-stagger inline-flex items-center gap-3 rounded-xl border border-[#56E6AD]/30 bg-[#10131D]/90 px-4 py-2.5 text-xs">
                <span className="text-[#56E6AD] font-semibold">Last drill:</span>
                <span className="text-white">{savedFocus.lastTitle}</span>
                <Link
                  href={`/practice?scenario=${savedFocus.lastScenario}`}
                  className="font-semibold text-[#52D6FF] hover:underline"
                >
                  Resume →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Scroll-Driven Storytelling Sections */}
      <div ref={storyRef} className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-24">
        {/* Section 1: Choose your environment */}
        <section className="story-band grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#52D6FF]">
              01 · Environment
            </span>
            <h2 className="font-display text-3xl font-semibold text-white">
              Choose your stage before rehearsal day
            </h2>
            <p className="text-sm leading-relaxed text-[#A6AABD]">
              Switch between an intimate club lectern, an investor pitch table with interactive
              jury members, or a multi-tier auditorium viewed from speaker eye level.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              {SHOWCASE_STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStageIdx(idx)}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                    idx === selectedStageIdx
                      ? "border-[#7957FF] bg-[#7957FF]/20 text-white"
                      : "border-[#F8F9FC]/10 bg-[#171B27] text-[#A6AABD] hover:text-white"
                  }`}
                >
                  <span className="block font-semibold">{st.label}</span>
                  <span className="mt-0.5 block text-[11px] opacity-75">
                    {st.count === 0 ? "Private" : `${st.count} seats`}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-xs text-[#A6AABD]">{activeStage.note}</p>
          </div>

          <div className="lg:col-span-7 aspect-[16/10] w-full">
            <StageViewport
              venue={activeStage.venue}
              roomMode={activeStage.roomMode}
              audiencePreset="neutral"
              audienceCount={activeStage.count}
              juryCount={activeStage.roomMode === "jury" ? 4 : 0}
              allowOrbit
              qualityTier={prefs.qualityTier}
              reducedMotion={prefs.reducedMotion}
            />
          </div>
        </section>

        {/* Section 2 & 3: Deliver & Understand (Explicitly labelled demonstration session) */}
        <section className="story-band space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-[#56E6AD]">
                02 &amp; 03 · Delivery &amp; Synchronized Evidence (Demonstration Session)
              </span>
              <h2 className="font-display text-3xl font-semibold text-white">
                See the exact second your voice dropped or sped up
              </h2>
              <p className="text-sm text-[#A6AABD]">
                Every word timestamp, relative loudness curve, internal pause, and candidate
                filler aligns to one playhead. Below is our synthetic sample walkthrough.
              </p>
            </div>
            <Link
              href="/practice?sample=1"
              className="text-xs font-semibold text-[#52D6FF] hover:underline"
            >
              Listen to synthetic sample audio →
            </Link>
          </div>

          <SpeechTimeline analysis={sampleAnalysis} />
        </section>

        {/* Section 4: Improve with every attempt */}
        <section className="story-band grid gap-8 rounded-3xl border border-[#F8F9FC]/10 bg-[#171B27] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#F5C879]">
              04 · Focused Section Retry
            </span>
            <h2 className="font-display text-3xl font-semibold text-white">
              Retry just the 20-second passage that slipped
            </h2>
            <p className="text-sm leading-relaxed text-[#A6AABD]">
              Select any 15–60 second window, set a single focus cue, record Take 2 immediately,
              and compare both audio waveforms side by side before exiting.
            </p>
          </div>
          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#F8F9FC]/10 bg-[#10131D] p-4 space-y-2">
              <span className="text-[11px] font-semibold uppercase text-[#FFAF45]">
                Take 1 · Middle transition (example)
              </span>
              <p className="tabular-counter text-2xl font-semibold text-white">-20.8 dBFS</p>
              <p className="text-xs text-[#A6AABD]">
                Energy dipped 8.6 dB below your opening hook; rushed into the closing sentence.
              </p>
            </div>
            <div className="rounded-2xl border border-[#56E6AD]/40 bg-[#10131D] p-4 space-y-2">
              <span className="text-[11px] font-semibold uppercase text-[#56E6AD]">
                Take 2 · Focused retry target
              </span>
              <p className="tabular-counter text-2xl font-semibold text-white">-12.9 dBFS</p>
              <p className="text-xs text-[#A6AABD]">
                Held a 1.4s pause after the turning point and matched opening vocal projection.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5: Final CTA */}
        <section className="story-band rounded-3xl border border-[#7957FF]/35 bg-gradient-to-br from-[#171B27] via-[#10131D] to-[#24182D] px-6 py-14 text-center space-y-5">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Your next standing ovation starts here.
          </h2>
          <p className="mx-auto max-w-xl text-sm text-[#A6AABD]">
            No account required. Audio stays on your machine, camera frames stay ephemeral in
            memory, and every coaching suggestion links to your exact words.
          </p>
          <div className="pt-2">
            <Link
              href="/practice"
              className="tm-btn-interactive inline-flex items-center gap-2 rounded-2xl bg-[#7957FF] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_-6px_rgba(121,87,255,0.65)] hover:bg-[#6A45F5]"
            >
              Start your first rehearsal
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
