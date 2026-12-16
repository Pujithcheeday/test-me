import React from "react";
import { AppShell } from "@/components/AppShell";
import { CinematicLanding } from "@/components/landing/CinematicLanding";

export default function HomePage() {
  return (
    <AppShell fullBleed>
      <CinematicLanding />
    </AppShell>
  );
}
