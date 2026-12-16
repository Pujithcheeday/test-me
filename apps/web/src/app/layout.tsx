import type { Metadata } from "next";
import "./globals.css";
import { SettingsProvider } from "@/components/SettingsProvider";

export const metadata: Metadata = {
  title: "test-me | Local-first speech rehearsal studio",
  description:
    "Practise speeches, Toastmasters evaluations, and startup pitches on a stage designed for honest feedback and focused retry.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#100F1C] text-[#EADFFF] antialiased">
        <SettingsProvider>{children}</SettingsProvider>
      </body>
    </html>
  );
}
