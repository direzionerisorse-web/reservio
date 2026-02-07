import React from "react";
import OpsAudioEnterprisePanel from "../ops/_components/OpsAudioEnterprisePanel";

export default function OpsAudioPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-4">
          <h1 className="text-xl font-semibold tracking-tight">Audio AI</h1>
          <p className="mt-1 text-sm text-slate-400">
            Briefing e Debrief audio, trascrizione e JSON operativo.
          </p>
        </div>
        <OpsAudioEnterprisePanel />
      </div>
    </div>
  );
}
