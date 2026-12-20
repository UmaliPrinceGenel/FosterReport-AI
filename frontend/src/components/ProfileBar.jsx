import { useState } from "react";
import { BookmarkPlus, ChevronDown, Trash2, Users } from "lucide-react";

export default function ProfileBar({
  profiles,
  activeProfileId,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
}) {
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [profileLabel, setProfileLabel] = useState("");

  const handleSave = (e) => {
    e.preventDefault();
    const trimmed = profileLabel.trim();
    if (!trimmed) return;
    onSaveProfile(trimmed);
    setProfileLabel("");
    setShowSaveDialog(false);
  };

  return (
    <section
      aria-label="Recurring home profiles"
      className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Saved Profiles (Local Only)
            </p>
            <div className="relative mt-0.5 flex items-center gap-2">
              <div className="relative">
                <select
                  value={activeProfileId}
                  onChange={(e) => onSelectProfile(e.target.value)}
                  className="appearance-none rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-8 text-sm font-medium text-slate-700 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="">Select a saved home profile...</option>
                  {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>

              {activeProfileId && (
                <button
                  type="button"
                  onClick={() => onDeleteProfile(activeProfileId)}
                  title="Delete selected profile"
                  className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowSaveDialog((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
          Save Current as Profile
        </button>
      </div>

      {showSaveDialog && (
        <form
          onSubmit={handleSave}
          className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
        >
          <input
            type="text"
            value={profileLabel}
            onChange={(e) => setProfileLabel(e.target.value)}
            placeholder="Profile name (e.g., Oak Street Home)"
            autoFocus
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            Save to Browser
          </button>
          <button
            type="button"
            onClick={() => setShowSaveDialog(false)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Cancel
          </button>
        </form>
      )}
    </section>
  );
}
