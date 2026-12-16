"use client";

import React, { useEffect, useRef } from "react";
import type { RealSessionSummary } from "@/lib/academy-storage";

export function ComparisonChart({ sessions }: { sessions: RealSessionSummary[] }) {
  const chartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!chartRef.current || sessions.length === 0) return;
    let disposed = false;
    let instance: import("echarts").ECharts | null = null;

    async function render() {
      const echarts = await import("echarts");
      if (disposed || !chartRef.current) return;
      instance = echarts.init(chartRef.current, undefined, { renderer: "svg" });

      const ordered = [...sessions].reverse().slice(-10);
      const labels = ordered.map((s, idx) => `#${idx + 1} ${s.title.slice(0, 12)}`);
      const wpmData = ordered.map((s) => s.speakingWpm ?? 0);
      const pauseData = ordered.map((s) => s.pauseCount ?? 0);

      instance.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          backgroundColor: "#171B27",
          borderColor: "rgba(248,249,252,0.12)",
          textStyle: { color: "#F8F9FC", fontSize: 12 },
        },
        legend: {
          data: ["Speaking WPM", "Internal Pauses"],
          textStyle: { color: "#A6AABD", fontSize: 11 },
        },
        grid: { left: 42, right: 42, top: 34, bottom: 32 },
        xAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: "#A6AABD", fontSize: 10 },
        },
        yAxis: [
          {
            type: "value",
            name: "WPM",
            nameTextStyle: { color: "#A6AABD", fontSize: 10 },
            splitLine: { lineStyle: { color: "rgba(248,249,252,0.06)" } },
            axisLabel: { color: "#A6AABD", fontSize: 10 },
          },
          {
            type: "value",
            name: "Pauses",
            nameTextStyle: { color: "#A6AABD", fontSize: 10 },
            splitLine: { show: false },
            axisLabel: { color: "#56E6AD", fontSize: 10 },
          },
        ],
        series: [
          {
            name: "Speaking WPM",
            type: "line",
            smooth: true,
            data: wpmData,
            lineStyle: { color: "#7957FF", width: 2.5 },
            itemStyle: { color: "#7957FF" },
          },
          {
            name: "Internal Pauses",
            type: "bar",
            yAxisIndex: 1,
            barMaxWidth: 20,
            data: pauseData,
            itemStyle: { color: "rgba(86, 230, 173, 0.65)", borderRadius: [4, 4, 0, 0] },
          },
        ],
      });

      const onResize = () => instance?.resize();
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    void render();

    return () => {
      disposed = true;
      try {
        instance?.dispose();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [sessions]);

  if (sessions.length === 0) {
    return (
      <div className="rounded-xl border border-[#F8F9FC]/10 bg-[#10131D] p-5 text-xs text-[#A6AABD]">
        Complete at least one local rehearsal to plot real session pace and pause trends.
      </div>
    );
  }

  return <div ref={chartRef} className="h-56 w-full" aria-label="Session comparison trend chart" />;
}
