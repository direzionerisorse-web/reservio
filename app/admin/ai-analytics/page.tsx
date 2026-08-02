// app/admin/ai-analytics/page.tsx
import AIAnalyticsDashboard from "@/components/ai/AIAnalyticsDashboard";

export const metadata = {
  title: "AI Analytics | WePax Admin",
};

export default function AIAnalyticsPage() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <nav className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <span className="hover:text-slate-900">Admin</span>
          <span className="mx-1">/</span>
          <span className="text-slate-900">AI Analytics</span>
        </nav>

        <AIAnalyticsDashboard />
      </div>
    </main>
  );
}
