import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  FolderKanban,
  Lock,
  Trash2,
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
        className={`fr-btn-press inline-flex h-8 max-w-[200px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] ${
          open || activeProfile
            ? "border-[var(--border-hover)] bg-[var(--bg-secondary-btn)] text-[var(--text-primary)]"
            : "border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        }`}
      >
        <FolderKanban
          className={`h-3.5 w-3.5 shrink-0 ${
            activeProfile ? "text-[var(--accent-text)]" : "text-[var(--text-muted)]"
          }`}
        />
        <span className="truncate">
          {activeProfile ? activeProfile.label : "Profiles"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Saved home profiles"
          className="animate-modal-in absolute left-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-[var(--shadow-popover)]"
        >
          {/* Popover Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Saved Profiles
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--semantic-emerald-border)] bg-[var(--semantic-emerald-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--semantic-emerald)]">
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
              className="fr-btn-press rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Profile List */}
          <div className="slim-scroll max-h-56 overflow-y-auto p-2">
            {profiles.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
                No saved profiles yet. Save your current home details below.
              </p>
            ) : (
              <ul className="space-y-1">
                {profiles.map((profile) => {
                  const isActive = profile.id === activeProfileId;
                  return (
                    <li
                      key={profile.id}
                      className={`group flex items-center gap-1 rounded-lg px-1 transition-colors ${
                        isActive ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={isActive}
                        title={
                          isActive
                            ? `Uncheck ${profile.label}`
                            : `Apply ${profile.label}`
                        }
                        onClick={() => {
                          onSelectProfile(profile.id);
                          setOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-2 pl-2 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isActive
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border-hover)] bg-transparent"
                          }`}
                        >
                          {isActive && <Check className="animate-pop-in h-2.5 w-2.5" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate text-xs font-medium ${
                              isActive
                                ? "text-[var(--text-primary)]"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {profile.label}
                          </p>
                          {profile.foster_home_parents && (
                            <p className="truncate text-[10px] text-[var(--text-muted)]">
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
                        className="fr-btn-press shrink-0 rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--semantic-rose-bg)] hover:text-[var(--semantic-rose)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--semantic-rose)]"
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
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5">
            {showSaveForm ? (
              <form onSubmit={handleSave} className="space-y-2">
                <input
                  type="text"
                  value={profileLabel}
                  onChange={(e) => setProfileLabel(e.target.value)}
                  placeholder="Profile name (e.g., Oak Street Home)"
                  autoFocus
                  className="fr-input py-1.5 text-xs"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSaveForm(false);
                      setProfileLabel("");
                    }}
                    className="fr-btn-press rounded-lg border border-[var(--border-subtle)] bg-transparent px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="fr-btn-press rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--accent-hover)]"
                  >
                    Save to Browser
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--text-muted)]">
                  Stored in localStorage
                </span>
                <button
                  type="button"
                  onClick={() => setShowSaveForm(true)}
                  className="fr-btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary-btn)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-secondary-btn-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-[var(--accent-text)]" />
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
