import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Lock,
  Trash2,
  Users,
  X,
} from "lucide-react";

export default function ProfileBar({
  profiles,
  activeProfileId,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
}) {
  const [open, setOpen] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [profileLabel, setProfileLabel] = useState("");
  const containerRef = useRef(null);

  const activeProfile = profiles.find((p) => p.id === activeProfileId);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setShowSaveForm(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setShowSaveForm(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleSave = (e) => {
    e.preventDefault();
    const trimmed = profileLabel.trim();
    if (!trimmed) return;
    onSaveProfile(trimmed);
    setProfileLabel("");
    setShowSaveForm(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex h-8 max-w-[200px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
          open || activeProfile
            ? "border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100/70"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Users className="h-3.5 w-3.5 shrink-0 text-teal-700" />
        <span className="truncate">
          {activeProfile ? activeProfile.label : "Profiles"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Saved home profiles"
          className="absolute left-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10"
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-800">Saved Profiles</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                <Lock className="h-2.5 w-2.5" />
                Local only
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setShowSaveForm(false);
              }}
              aria-label="Close profiles popover"
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Profile List */}
          <div className="slim-scroll max-h-56 overflow-y-auto p-2">
            {profiles.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-slate-400">
                No saved profiles yet. Save your current home details below.
              </p>
            ) : (
              <ul className="space-y-1">
                {profiles.map((profile) => {
                  const isActive = profile.id === activeProfileId;
                  return (
                    <li
                      key={profile.id}
                      className={`group flex items-center gap-1 rounded-lg px-1 transition ${
                        isActive ? "bg-teal-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProfile(profile.id);
                          setOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-2 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 rounded-lg"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isActive
                              ? "border-teal-600 bg-teal-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {isActive && <Check className="h-2.5 w-2.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-xs font-medium ${
                              isActive ? "text-teal-900" : "text-slate-700"
                            }`}
                          >
                            {profile.label}
                          </p>
                          {profile.foster_home_parents && (
                            <p className="truncate text-[10px] text-slate-400">
                              {profile.foster_home_parents}
                            </p>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        title={`Delete ${profile.label}`}
                        aria-label={`Delete ${profile.label}`}
                        className="shrink-0 rounded-md p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Save Current Form / Trigger */}
          <div className="border-t border-slate-100 bg-slate-50/50 p-2.5">
            {showSaveForm ? (
              <form onSubmit={handleSave} className="space-y-2">
                <input
                  type="text"
                  value={profileLabel}
                  onChange={(e) => setProfileLabel(e.target.value)}
                  placeholder="Profile name (e.g., Oak Street Home)"
                  autoFocus
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSaveForm(false);
                      setProfileLabel("");
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-teal-800"
                  >
                    Save to Browser
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400">Stored in localStorage</span>
                <button
                  type="button"
                  onClick={() => setShowSaveForm(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save Current
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
