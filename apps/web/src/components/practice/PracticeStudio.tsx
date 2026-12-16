"use client";

import React, { useEffect, useReducer, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAppSettings } from "@/components/SettingsProvider";
import { StageViewport } from "@/components/StageViewport";
import { SetupPanel } from "@/components/practice/SetupPanel";
import { LiveRoom } from "@/components/practice/LiveRoom";
import { ReviewPanel } from "@/components/practice/ReviewPanel";
import { RubricEditor } from "@/components/practice/RubricEditor";
import { submitAndPollAnalysis } from "@/lib/api";
import { appendRealSessionSummary } from "@/lib/academy-storage";
import { safeRevokeObjectUrl } from "@/lib/media";
import { buildSampleConfig, buildSampleTake } from "@/lib/sample-rehearsal";
import { sessionReducer, type SessionState } from "@/lib/session-machine";
import { SCENARIO_PRESETS, type AnalysisResult, type RehearsalConfig, type RecordedTake, type RoomMode, type ScenarioId, type VenueType } from "@/lib/types";

function createInitialConfig(params: {
  scenarioParam?: string | null;
  venueParam?: string | null;
  roomParam?: string | null;
  goalParam?: string | null;
  audioOnlyDefault?: boolean;
}): RehearsalConfig {
  const matched =
    SCENARIO_PRESETS.find((p) => p.id === (params.scenarioParam as ScenarioId)) ??
    SCENARIO_PRESETS[0]!;
  const venue: VenueType =
    params.venueParam === "meeting_room" ||
    params.venueParam === "boardroom" ||
    params.venueParam === "auditorium"
      ? params.venueParam
      : matched.defaultVenue;
  const roomMode: RoomMode =
    params.roomParam === "mirror" ||
    params.roomParam === "audience" ||
    params.roomParam === "jury"
      ? params.roomParam
      : matched.defaultRoom;

  return {
    sessionId: `sess-${Date.now()}`,
    scenario: matched.id,
    title: matched.name,
    objective: params.goalParam || matched.sampleObjective,
    audienceLabel: "Practice audience",
    language: "en",
    thresholds: { ...matched.defaultThresholds },
    personalFocus: "",
    scriptText: "",
    speakerNotes: "",
    roomMode,
    venue,
    audiencePreset: "neutral",
    distractionsEnabled: false,
    competitionMode: false,
    liveCoachingEnabled: false,
    audioOnly: Boolean(params.audioOnlyDefault),
    countdownEnabled: true,
    countdownCuesAudible: true,
    timerDisplayMode: "elapsed",
    timerFontPx: 80,
    rubricCriteria: [],
  };
}

export function PracticeStudio() {
  const searchParams = useSearchParams();
  const { prefs, saveFocus } = useAppSettings();

  const initialScenario = searchParams.get("scenario");
  const initialVenue = searchParams.get("venue");
  const initialRoom = searchParams.get("room");
  const initialGoal = searchParams.get("goal");
  const isSampleParam = searchParams.get("sample") === "1";

  const [state, dispatch] = useReducer(
    sessionReducer,
    undefined,
    (): SessionState => {
      if (isSampleParam) {
        return {
          phase: "review",
          config: buildSampleConfig(),
          primaryTake: buildSampleTake(),
          retryTake: null,
          retrySelection: null,
          notes: [
            {
              id: "sample-note-1",
              timeMs: 4200,
              text: "Good deliberate pause after 'workspace'",
            },
            {
              id: "sample-note-2",
              timeMs: 6500,
              text: "Volume drops slightly in middle — project toward back row",
            },
          ],
        };
      }
      return {
        phase: "setup",
        setupStep: "purpose",
        config: createInitialConfig({
          scenarioParam: initialScenario,
          venueParam: initialVenue,
          roomParam: initialRoom,
          goalParam: initialGoal,
          audioOnlyDefault: prefs.audioOnlyDefault,
        }),
      };
    }
  );

  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);

  // Track ephemeral object URLs so all audio blobs are revoked on exit/unmount
  const activeUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (state.phase === "review") {
      if (state.primaryTake.audioUrl) activeUrlsRef.current.add(state.primaryTake.audioUrl);
      if (state.retryTake?.audioUrl) activeUrlsRef.current.add(state.retryTake.audioUrl);
    }
  }, [state]);

  useEffect(() => {
    const urls = activeUrlsRef.current;
    return () => {
      for (const url of urls) {
        safeRevokeObjectUrl(url);
      }
      urls.clear();
    };
  }, []);

  const handleStartSample = () => {
    const sampleCfg = buildSampleConfig();
    const sampleTake = buildSampleTake();
    dispatch({ type: "UPDATE_CONFIG", patch: sampleCfg });
    dispatch({
      type: "ENTER_REVIEW",
      primaryTake: sampleTake,
      retryTake: null,
      retrySelection: null,
    });
  };

  const handleLiveFinish = async (take: RecordedTake, isRetryTake = false) => {
    if (take.audioUrl) activeUrlsRef.current.add(take.audioUrl);
    setAnalysisError(null);

    const existingPrimary = isRetryTake ? primaryTakeCacheRef.current : null;

    if (!isRetryTake) {
      // Save non-audio focus goal locally for return-visit "Resume drill"
      saveFocus({
        lastTitle: state.config.title || "Recent rehearsal",
        lastScenario: state.config.scenario,
        lastObjective: state.config.objective,
        lastNextDrill: state.config.personalFocus,
        updatedAtIso: new Date().toISOString(),
      });
    }

    if (!take.audioBlob) {
      dispatch({
        type: "ENTER_REVIEW",
        primaryTake: existingPrimary ?? take,
        retryTake: isRetryTake ? take : null,
      });
      return;
    }

    dispatch({
      type: "START_ANALYZING",
      primaryTake: existingPrimary ?? take,
      retryTake: isRetryTake ? take : null,
      stageLabel: "Decoding audio locally",
    });

    const controller = new AbortController();
    analysisAbortRef.current = controller;

    try {
      const result = await submitAndPollAnalysis({
        blob: take.audioBlob,
        sessionId: state.config.sessionId,
        language: state.config.language,
        onProgress: (stage, progress) => {
          const labels: Record<string, string> = {
            queued: "Queued in local worker",
            decoding: "Decoding audio stream",
            transcribing: "Transcribing locally with faster-whisper",
            acoustics: "Extracting loudness, pitch & pause tracks",
            completed: "Finalizing report",
          };
          dispatch({
            type: "ANALYSIS_PROGRESS",
            stageLabel: labels[stage] ?? stage,
            progress,
          });
        },
        signal: controller.signal,
      });
      const enrichedTake: RecordedTake = { ...take, analysis: result };
      if (!isRetryTake) {
        appendRealSessionSummary({
          id: state.config.sessionId,
          title: state.config.title || "Practice rehearsal",
          scenario: state.config.scenario,
          objective: state.config.objective,
          durationMs: result.acoustics.duration_ms || take.durationMs,
          speakingWpm: result.acoustics.speaking_wpm,
          fillerCount: result.disfluencies.filter((d) => !d.dismissed).length,
          pauseCount: result.acoustics.pauses.length,
          pitchMedianHz: result.acoustics.pitch.median_hz,
          createdAtIso: new Date().toISOString(),
          nextDrill: state.config.personalFocus || undefined,
        });
      }
      dispatch({
        type: "ENTER_REVIEW",
        primaryTake: existingPrimary ?? enrichedTake,
        retryTake: isRetryTake ? enrichedTake : null,
      });
    } catch (err) {
      if (!isRetryTake) {
        appendRealSessionSummary({
          id: state.config.sessionId,
          title: state.config.title || "Practice rehearsal",
          scenario: state.config.scenario,
          objective: state.config.objective,
          durationMs: take.durationMs,
          speakingWpm: null,
          fillerCount: null,
          pauseCount: null,
          pitchMedianHz: null,
          createdAtIso: new Date().toISOString(),
          nextDrill: state.config.personalFocus || undefined,
        });
      }
      setAnalysisError(
        err instanceof Error
          ? `${err.message} (Audio playback and manual notes remain available.)`
          : "Local analysis companion unreachable; audio playback and notes remain available."
      );
      dispatch({
        type: "ENTER_REVIEW",
        primaryTake: existingPrimary ?? take,
        retryTake: isRetryTake ? take : null,
      });
    } finally {
      analysisAbortRef.current = null;
    }
  };

  // Preserve primaryTake across retry flow using ref
  const primaryTakeCacheRef = useRef<RecordedTake | null>(null);
  if (state.phase === "review") {
    primaryTakeCacheRef.current = state.primaryTake;
  }

  const handleFinishWithRetrySupport = (take: RecordedTake) => {
    const isRetry =
      (state.phase === "rehearsing" || state.phase === "paused") && state.isRetry;
    void handleLiveFinish(take, isRetry);
  };

  const isLiveScreen =
    state.phase === "countdown" ||
    state.phase === "rehearsing" ||
    state.phase === "paused";

  return (
    <AppShell hideChrome={isLiveScreen}>
      {state.phase === "setup" && (
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12 lg:min-h-[calc(100vh-120px)]">
            {/* 60% Live Scene Preview (7 of 12 cols ~ 58.3%) */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="aspect-[16/10] w-full flex-1">
                <StageViewport
                  venue={state.config.venue}
                  roomMode={state.config.roomMode}
                  audiencePreset={state.config.audiencePreset}
                  qualityTier={prefs.qualityTier}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#EADFFF]/70">
                <span>
                  Goal: {state.config.objective || "Add your rehearsal goal on the right."}
                </span>
                <span>
                  {state.config.audioOnly
                    ? "Camera off · Audio-only"
                    : "Camera preview ephemeral · never saved"}
                </span>
              </div>
            </div>

            {/* 40% Brightened Control Panel */}
            <div className="lg:col-span-5">
              <SetupPanel
                step={state.setupStep}
                config={state.config}
                onStepChange={(step) => dispatch({ type: "SET_SETUP_STEP", step })}
                onConfigChange={(patch) => dispatch({ type: "UPDATE_CONFIG", patch })}
                onStartRehearsal={() => {
                  if (state.config.countdownEnabled) {
                    dispatch({ type: "START_COUNTDOWN", isRetry: false, seconds: 10 });
                  } else {
                    dispatch({ type: "ENTER_LIVE", isRetry: false });
                  }
                }}
                onStartSample={handleStartSample}
                extraPurposeSlot={
                  <RubricEditor
                    criteria={state.config.rubricCriteria}
                    onChange={(rubricCriteria) =>
                      dispatch({ type: "UPDATE_CONFIG", patch: { rubricCriteria } })
                    }
                  />
                }
              />
            </div>
          </div>
        </div>
      )}

      {isLiveScreen && (
        <LiveRoom
          config={state.config}
          isCountdown={state.phase === "countdown"}
          countdownSec={state.phase === "countdown" ? state.remainingSeconds : 0}
          isPaused={state.phase === "paused"}
          isRetry={state.isRetry}
          notes={
            state.phase === "rehearsing" || state.phase === "paused" ? state.notes : []
          }
          onTickCountdown={() => dispatch({ type: "TICK_COUNTDOWN" })}
          onPause={() => dispatch({ type: "PAUSE_LIVE" })}
          onResume={() => dispatch({ type: "RESUME_LIVE" })}
          onAddNote={(note) => dispatch({ type: "ADD_NOTE", note })}
          onFinish={handleFinishWithRetrySupport}
          onCancelToSetup={() => dispatch({ type: "RETURN_TO_SETUP" })}
          retryFocusCue={
            state.isRetry
              ? state.config.personalFocus || "Focus on projection & pacing."
              : undefined
          }
          stageRenderer={({ timingBand, elapsedSec }) => (
            <StageViewport
              venue={state.config.venue}
              roomMode={state.config.roomMode}
              audiencePreset={state.config.audiencePreset}
              timingBand={timingBand}
              elapsedSec={elapsedSec}
              distractionsEnabled={state.config.distractionsEnabled}
              qualityTier={prefs.qualityTier}
            />
          )}
        />
      )}

      {state.phase === "analyzing" && (
        <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D5FA73]" />
          <p className="mt-4 text-base font-medium text-white">{state.stageLabel}</p>
          <p className="mt-1 tabular-counter text-xs text-[#EADFFF]/70">
            {state.progress}% complete
          </p>
          <button
            type="button"
            onClick={() => analysisAbortRef.current?.abort()}
            className="mt-5 rounded-xl border border-[#EADFFF]/25 px-4 py-2 text-xs font-semibold text-[#EADFFF] hover:bg-[#24182D]"
          >
            Cancel analysis &amp; open playback
          </button>
        </div>
      )}

      {state.phase === "review" && (
        <ReviewPanel
          config={state.config}
          primaryTake={state.primaryTake}
          retryTake={state.retryTake}
          retrySelection={state.retrySelection}
          notes={state.notes}
          onAddNote={(note) => dispatch({ type: "ADD_NOTE", note })}
          onUpdateNote={(id, text) => dispatch({ type: "UPDATE_NOTE", id, text })}
          onDeleteNote={(id) => dispatch({ type: "DELETE_NOTE", id })}
          onSelectRetryWindow={(selection) =>
            dispatch({ type: "SET_RETRY_SELECTION", selection })
          }
          onStartRetry={(selection) => {
            dispatch({ type: "SET_RETRY_SELECTION", selection });
            if (state.config.countdownEnabled) {
              dispatch({ type: "START_COUNTDOWN", isRetry: true, seconds: 10 });
            } else {
              dispatch({ type: "ENTER_LIVE", isRetry: true });
            }
          }}
          onBackToSetup={() => {
            safeRevokeObjectUrl(state.primaryTake.audioUrl);
            safeRevokeObjectUrl(state.retryTake?.audioUrl);
            dispatch({ type: "RETURN_TO_SETUP" });
          }}
          onSaveFocusGoal={(nextDrill) =>
            saveFocus({
              lastTitle: state.config.title || "Focused drill",
              lastScenario: state.config.scenario,
              lastObjective: state.config.objective,
              lastNextDrill: nextDrill,
              updatedAtIso: new Date().toISOString(),
            })
          }
          analysisError={analysisError}
          onUpdateAnalysis={(updated: AnalysisResult) => {
            dispatch({
              type: "ENTER_REVIEW",
              primaryTake: { ...state.primaryTake, analysis: updated },
              retryTake: state.retryTake,
              retrySelection: state.retrySelection,
            });
          }}
        />
      )}

      {state.phase === "error" && (
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-semibold text-white">Session interrupted</h1>
          <p className="mt-2 text-sm text-[#FF867F]">{state.message}</p>
          <button
            type="button"
            onClick={() => dispatch({ type: "RETURN_TO_SETUP" })}
            className="mt-6 rounded-xl bg-[#592CE5] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Return to setup
          </button>
        </div>
      )}
    </AppShell>
  );
}
