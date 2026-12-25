import { Lock, Sparkles } from "lucide-react";
import { FORM_TABS, getNarrativeProgress, getTabStatus } from "../data/formTabs";

export default function FormSidebar({
  activeTab,
  onSelectTab,
  formData,
  validationErrors,
}) {
  const { filled, total } = getNarrativeProgress(formData);
  const progressPct = total > 0 ? Math.round((filled / total) * 100) : 0;

  return (
    <aside
      aria-label="Report sections"
      className="flex shrink-0 flex-col border-b border-slate-200 bg-white lg:w-60 lg:border-b-0 lg:border-r"
    >
      {/* Navigation items — horizontal scroll on mobile, vertical list on desktop */}
      <nav className="slim-scroll flex gap-1 overflow-x-auto p-2 lg:flex-1 lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:overflow-x-visible lg:p-2.5">
        {FORM_TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          const status = getTabStatus(tab.id, formData, validationErrors);
          const isLocal = tab.mode === "local";

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? "step" : undefined}
              className={`group flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 lg:w-full ${
                isActive
                  ? "bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-200/80"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                    isLocal
                      ? isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-emerald-600 group-hover:bg-emerald-50"
                      : isActive
                        ? "bg-teal-100 text-teal-700"
                        : "bg-slate-100 text-teal-600 group-hover:bg-teal-50"
                  }`}
                  title={
                    isLocal
                      ? "Local only — never sent to AI"
                      : tab.mode === "mixed"
                        ? "AI settings + Local-only header"
                        : "AI-expanded narrative (masked before sending)"
                  }
                >
                  {isLocal ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                </span>
                <span className="truncate whitespace-nowrap">
                  <span className="mr-1 text-[10px] font-semibold text-slate-400">
                    {index + 1}.
                  </span>
                  {tab.label}
                </span>
              </span>

              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  status.hasError
                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                    : status.complete
                      ? "bg-emerald-50 text-emerald-700"
                      : status.hasContent
                        ? "bg-amber-50 text-amber-700"
                        : "bg-slate-100 text-slate-500"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    status.hasError
                      ? "bg-rose-500"
                      : status.complete
                        ? "bg-emerald-500"
                        : status.hasContent
                          ? "bg-amber-500"
                          : "bg-slate-300"
                  }`}
                />
                {status.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Legend + Overall Progress (desktop) */}
      <div className="hidden border-t border-slate-100 bg-slate-50/70 p-3 lg:block">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-700">Narrative Notes</span>
          <span className="font-semibold tabular-nums text-teal-800">
            {filled} / {total} filled
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-2.5 w-2.5 text-teal-600" />
            AI-expanded
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-2.5 w-2.5 text-emerald-600" />
            Local only
          </span>
        </div>
      </div>
    </aside>
  );
}
