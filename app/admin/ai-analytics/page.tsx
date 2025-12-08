// app/admin/ai-analytics/page.tsx
import AIAnalyticsDashboard from "@/components/ai/AIAnalyticsDashboard";

export const metadata = {
  title: "AI Analytics | Reservio Admin",
};

export default function AIAnalyticsPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 md:px-8 md:py-8">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Breadcrumb semplice */}
        <nav className="text-xs text-slate-400">
          <span className="hover:text-slate-200 cursor-pointer">Admin</span>
          <span className="mx-1">/</span>
          <span className="text-cyan-200">AI Analytics</span>
        </nav>

        <AIAnalyticsDashboard />
      </div>
    </main>
  );
}
