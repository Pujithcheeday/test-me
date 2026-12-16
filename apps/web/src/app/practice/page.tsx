import React, { Suspense } from "react";
import { PracticeStudio } from "@/components/practice/PracticeStudio";

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#100F1C] flex items-center justify-center text-sm text-[#EADFFF]">
          Preparing practice stage...
        </div>
      }
    >
      <PracticeStudio />
    </Suspense>
  );
}
