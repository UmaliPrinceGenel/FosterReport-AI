import {
  CalendarDays,
  Check,
  Clock,
  FileCheck2,
  Footprints,
  GraduationCap,
  HeartHandshake,
  Lock,
  PenLine,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { FORM_TABS, getNarrativeProgress, getTabStatus } from "../data/formTabs";

const TAB_ICONS = {
  setup: SlidersHorizontal,
  routines: Clock,
  developmental: Footprints,
  behavior: HeartHandshake,
  school: GraduationCap,
  appointments: CalendarDays,
  visits: Users,
  footer: FileCheck2,
};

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
      className="flex shrink-0 flex-col border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:w-64 lg:border-b-0 lg:border-r"
    >
      {/* Navigation items — horizontal scroll on mobile, vertical list on desktop */}
      <nav className="slim-scroll flex gap-1 overflow-x-auto p-2 lg:flex-1 lg:flex-col lg:gap-0.5 lg:overflow-y-auto lg:overflow-x-visible lg:px-2 lg:py-2.5">
        {FORM_TABS.map((tab, index) => {
          const isActive = activeTab === tab.id;
          const status = getTabStatus(tab.id, formData, validationErrors);
          const Icon = TAB_ICONS[tab.id] || SlidersHorizontal;
          const isLocal = tab.mode === "local";

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? "step" : undefined}
              className={`fr-btn-press group flex shrink-0 items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] lg:w-full lg:rounded-r-none ${
                isActive
                  ? "sidebar-item-active"
                  : "border-r-2 border-r-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              }`}
              title={
                isLocal
                  ? "Local only — never sent to AI"
                  : tab.mode === "mixed"
                    ? "AI settings + Local-only header"
                    : "AI-expanded narrative (masked before sending)"
              }
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 transition-colors ${
                    isActive
                      ? "text-[var(--accent-text)]"
                      : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"
                  }`}
                />
                <span className="whitespace-nowrap">
                  <span className="mr-1 tabular-nums text-[11px] font-medium text-[var(--text-muted)]">
                    {index + 1}.
                  </span>
                  {tab.label}
                </span>
              </span>

              <span
                className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-medium tabular-nums ${
                  status.hasError
                    ? "text-[var(--semantic-rose)]"
                    : status.complete
                      ? "text-[var(--semantic-emerald)]"
                      : status.hasContent
                        ? "text-[var(--semantic-amber)]"
                        : "text-[var(--text-muted)]"
                }`}
              >
                {status.complete && !status.hasError && (
                  <Check
                    key={`${tab.id}-done`}
                    className="animate-pop-in h-3 w-3 shrink-0"
                    strokeWidth={2.5}
                  />
                )}
                <span>{status.label}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Legend + Overall Progress (desktop) */}
      <div className="hidden border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 lg:block">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">Narrative Notes</span>
          <span className="font-semibold tabular-nums text-[var(--text-primary)]">
            {filled} / {total}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <PenLine className="h-2.5 w-2.5 text-[var(--accent-text)]" />
            AI-expanded
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-2.5 w-2.5 text-[var(--semantic-emerald)]" />
            Local only
          </span>
        </div>
      </div>
    </aside>
  );
}
