"use client";

import React, { useState } from "react";
import { FileUp, Plus, Trash2 } from "lucide-react";
import { extractRubricFile } from "@/lib/api";
import type { RubricCriterion } from "@/lib/types";

interface RubricEditorProps {
  criteria: RubricCriterion[];
  onChange: (criteria: RubricCriterion[]) => void;
}

export function RubricEditor({ criteria, onChange }: RubricEditorProps) {
  const [manualPaste, setManualPaste] = useState("");
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const addEmptyCriterion = () => {
    onChange([
      ...criteria,
      {
        id: `crit-${Date.now()}`,
        title: "New rubric criterion",
        description: "",
        weight: 1,
        evidenceRequired: true,
      },
    ]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNotice(null);

    try {
      // Handle local .txt directly if companion API is offline
      if (file.name.toLowerCase().endsWith(".txt")) {
        try {
          const res = await extractRubricFile(file);
          if (res.status === "ok" && res.criteria.length > 0) {
            onChange([...criteria, ...res.criteria]);
            return;
          }
          if (res.notice) {
            setUploadNotice(res.notice);
            setShowPasteFallback(true);
            return;
          }
        } catch {
          // Local browser fallback for TXT files when API is offline
          const text = await file.text();
          const parsed = text
            .split(/\r?\n/)
            .map((l) => l.replace(/^(?:[-*]|\d+[.)])\s+/, "").trim())
            .filter((l) => l.length >= 4)
            .map((l, idx) => ({
              id: `crit-txt-${Date.now()}-${idx}`,
              title: l.slice(0, 140),
              description: l,
              weight: 1,
              evidenceRequired: true,
              pageRef: "TXT (browser)",
            }));
          if (parsed.length > 0) {
            onChange([...criteria, ...parsed]);
            return;
          }
        }
      } else {
        const res = await extractRubricFile(file);
        if (res.status === "ok" && res.criteria.length > 0) {
          onChange([...criteria, ...res.criteria]);
        } else {
          setUploadNotice(
            res.notice || "Could not extract text automatically. Paste criteria below."
          );
          setShowPasteFallback(true);
        }
      }
    } catch (err) {
      setUploadNotice(
        err instanceof Error
          ? `${err.message}. You can paste rubric lines manually below.`
          : "Extraction failed. Paste rubric lines manually below."
      );
      setShowPasteFallback(true);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handlePasteImport = () => {
    const lines = manualPaste
      .split(/\r?\n/)
      .map((l) => l.replace(/^(?:[-*]|\d+[.)])\s+/, "").trim())
      .filter((l) => l.length >= 3);
    if (lines.length === 0) return;

    const added: RubricCriterion[] = lines.map((l, idx) => ({
      id: `crit-manual-${Date.now()}-${idx}`,
      title: l.slice(0, 140),
      description: l,
      weight: 1,
      evidenceRequired: true,
      pageRef: "Manual paste",
    }));
    onChange([...criteria, ...added]);
    setManualPaste("");
    setShowPasteFallback(false);
  };

  return (
    <div className="rounded-xl border border-[#100F1C]/12 bg-white p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-[#100F1C]">
            Evaluation rubric / criteria ({criteria.length})
          </span>
          <span className="block text-[11px] text-[#100F1C]/60">
            Extracted locally; confirm criteria before recording. Treated strictly as data.
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-[#100F1C]/20 px-2.5 py-1 text-xs font-medium hover:bg-[#100F1C]/5">
            <FileUp className="h-3.5 w-3.5" />
            {uploading ? "Extracting..." : "PDF / TXT"}
            <input
              type="file"
              accept=".pdf,.txt,.md"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
          <button
            type="button"
            onClick={() => setShowPasteFallback((v) => !v)}
            className="text-xs font-medium text-[#592CE5] hover:underline"
          >
            Paste
          </button>
          <button
            type="button"
            onClick={addEmptyCriterion}
            className="inline-flex items-center gap-1 rounded-lg bg-[#592CE5]/10 px-2.5 py-1 text-xs font-semibold text-[#592CE5]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {uploadNotice && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
          {uploadNotice}
        </div>
      )}

      {showPasteFallback && (
        <div className="space-y-2 rounded-lg border border-[#100F1C]/15 bg-[#FBF9FF] p-2.5">
          <textarea
            rows={3}
            value={manualPaste}
            onChange={(e) => setManualPaste(e.target.value)}
            placeholder="Paste one criterion per line..."
            className="w-full rounded border border-[#100F1C]/20 bg-white p-2 text-xs"
          />
          <button
            type="button"
            onClick={handlePasteImport}
            className="rounded-lg bg-[#592CE5] px-3 py-1 text-xs font-semibold text-white"
          >
            Import lines
          </button>
        </div>
      )}

      {criteria.length > 0 && (
        <ul className="space-y-2 max-h-48 overflow-y-auto">
          {criteria.map((c, idx) => (
            <li
              key={c.id}
              className="rounded-lg border border-[#100F1C]/10 bg-[#FBF9FF] p-2 text-xs space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label={`Criterion ${idx + 1} title`}
                  value={c.title}
                  onChange={(e) =>
                    onChange(
                      criteria.map((item) =>
                        item.id === c.id ? { ...item, title: e.target.value } : item
                      )
                    )
                  }
                  className="flex-1 rounded border border-[#100F1C]/15 bg-white px-2 py-1 font-medium"
                />
                {c.pageRef && (
                  <span className="shrink-0 rounded bg-[#100F1C]/10 px-1.5 py-0.5 text-[10px]">
                    {c.pageRef}
                  </span>
                )}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  aria-label={`Criterion ${idx + 1} weight`}
                  value={c.weight}
                  onChange={(e) =>
                    onChange(
                      criteria.map((item) =>
                        item.id === c.id
                          ? { ...item, weight: Number(e.target.value) || 1 }
                          : item
                      )
                    )
                  }
                  className="w-14 rounded border border-[#100F1C]/15 bg-white px-1.5 py-1 text-center tabular-counter"
                />
                <button
                  type="button"
                  onClick={() => onChange(criteria.filter((item) => item.id !== c.id))}
                  aria-label="Remove criterion"
                  className="text-[#100F1C]/45 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
