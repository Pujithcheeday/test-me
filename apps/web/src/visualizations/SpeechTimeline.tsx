"use client";

import React, { useEffect, useRef } from "react";
import type { AnalysisResult } from "@/lib/types";
import { formatClockMs } from "@/lib/clock";

interface SpeechTimelineProps {
  analysis: AnalysisResult;
  currentPlayMs?: number;
  onSeekMs?: (ms: number) => void;
}

export function SpeechTimeline({
  analysis,
  currentPlayMs = 0,
  onSeekMs,
}: SpeechTimelineProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<import("echarts").ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;
    let disposed = false;

    async function init() {
      const echarts = await import("echarts");
      if (disposed || !chartRef.current) return;
      const chart = echarts.init(chartRef.current, undefined, { renderer: "svg" });
      instanceRef.current = chart;

      const { acoustics, disfluencies } = analysis;
      const times = acoustics.loudness_track.map((p) => formatClockMs(p.time_ms));
      const dbfsVals = acoustics.loudness_track.map((p) => p.relative_dbfs);

      // Align pace windows to nearest loudness timestamps
      const paceSeries = acoustics.loudness_track.map((pt) => {
        const win = acoustics.pace_track.find(
          (w) => pt.time_ms >= w.start_ms && pt.time_ms <= w.end_ms
        );
        return win ? win.wpm : null;
      });

      const pauseMarks = acoustics.pauses.map((p) => ({
        name: "Pause",
        xAxis: formatClockMs(p.start_ms),
        value: `${(p.duration_ms / 1000).toFixed(1)}s`,
      }));

      const fillerPoints = disfluencies
        .filter((d) => !d.dismissed)
        .map((d) => ({
          name: d.phrase,
          coord: [formatClockMs(d.start_ms), -18],
          value: d.phrase,
        }));

      chart.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          backgroundColor: "#171B27",
          borderColor: "rgba(248,249,252,0.15)",
          textStyle: { color: "#F8F9FC", fontSize: 12 },
        },
        legend: {
          data: ["Relative Loudness (dBFS)", "Rolling Pace (WPM)"],
          textStyle: { color: "#A6AABD", fontSize: 11 },
          top: 0,
        },
        grid: { left: 48, right: 48, top: 38, bottom: 48 },
        dataZoom: [
          { type: "inside" },
          {
            type: "slider",
            height: 18,
            bottom: 8,
            borderColor: "rgba(248,249,252,0.12)",
            fillerColor: "rgba(121,87,255,0.22)",
            textStyle: { color: "#A6AABD", fontSize: 10 },
          },
        ],
        xAxis: {
          type: "category",
          data: times,
          axisLine: { lineStyle: { color: "rgba(248,249,252,0.2)" } },
          axisLabel: { color: "#A6AABD", fontSize: 10 },
        },
        yAxis: [
          {
            type: "value",
            name: "dBFS",
            min: -65,
            max: 0,
            nameTextStyle: { color: "#A6AABD", fontSize: 10 },
            splitLine: { lineStyle: { color: "rgba(248,249,252,0.06)" } },
            axisLabel: { color: "#A6AABD", fontSize: 10 },
          },
          {
            type: "value",
            name: "WPM",
            min: 60,
            max: 260,
            nameTextStyle: { color: "#A6AABD", fontSize: 10 },
            splitLine: { show: false },
            axisLabel: { color: "#52D6FF", fontSize: 10 },
          },
        ],
        series: [
          {
            name: "Relative Loudness (dBFS)",
            type: "line",
            smooth: 0.3,
            data: dbfsVals,
            lineStyle: { color: "#7957FF", width: 2.2 },
            areaStyle: {
              color: {
                type: "linear",
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: "rgba(121, 87, 255, 0.42)" },
                  { offset: 1, color: "rgba(121, 87, 255, 0.02)" },
                ],
              },
            },
            markLine: {
              symbol: "none",
              label: { formatter: "Pause", color: "#F5C879", fontSize: 10 },
              lineStyle: { color: "#F5C879", type: "dashed", opacity: 0.7 },
              data: pauseMarks,
            },
            markPoint: {
              symbol: "pin",
              symbolSize: 28,
              itemStyle: { color: "#FF647C" },
              data: fillerPoints,
            },
          },
          {
            name: "Rolling Pace (WPM)",
            type: "line",
            yAxisIndex: 1,
            smooth: 0.25,
            connectNulls: true,
            data: paceSeries,
            lineStyle: { color: "#52D6FF", width: 2 },
            itemStyle: { color: "#52D6FF" },
          },
        ],
      });

      chart.on("click", (params) => {
        if (!onSeekMs) return;
        const idx = params.dataIndex;
        const pt = acoustics.loudness_track[idx];
        if (pt) onSeekMs(pt.time_ms);
      });

      const handleResize = () => chart.resize();
      window.addEventListener("resize", handleResize);
      return () => {
        window.removeEventListener("resize", handleResize);
      };
    }

    void init();

    return () => {
      disposed = true;
      try {
        instanceRef.current?.dispose();
      } catch {
        // Ignore dispose errors
      }
      instanceRef.current = null;
    };
  }, [analysis, onSeekMs]);

  const progressPct =
    analysis.acoustics.duration_ms > 0
      ? Math.min(100, Math.max(0, (currentPlayMs / analysis.acoustics.duration_ms) * 100))
      : 0;

  return (
    <div className="rounded-2xl border border-[#F8F9FC]/10 bg-[#171B27] p-4 text-[#F8F9FC]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Synchronized speech timeline (Loudness, Pace, Pauses & Fillers)
          </h3>
          <p className="text-[11px] text-[#A6AABD]">
            Click any point to jump audio playback · Scroll or drag slider to zoom.
          </p>
        </div>
        <span className="tabular-counter text-xs font-medium text-[#52D6FF]">
          Playhead: {formatClockMs(currentPlayMs)}
        </span>
      </div>

      {/* Synchronized playhead rail */}
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[#202536] mb-2">
        <div
          className="h-full bg-[#56E6AD] transition-[width] duration-100"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div ref={chartRef} className="h-64 w-full" aria-label="Interactive speech timeline chart" />
    </div>
  );
}
