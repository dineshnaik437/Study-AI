import React from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Layers,
  LogIn,
  LogOut,
  Upload,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/study';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExportJson: () => void;
  counts: {
    materials: number;
    flashcards: number;
    quizzes: number;
    hasPlan: boolean;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Analytics', icon: BarChart3 },
  { id: 'materials', label: 'Materials', icon: Upload },
  { id: 'summaries', label: 'Summaries', icon: FileText },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'quizzes', label: 'Quizzes', icon: CheckCircle2 },
  { id: 'schedule', label: 'Study Plan', icon: CalendarDays },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onExportJson,
  counts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const getCountLabel = (id: NavSection): string | null => {
    if (id === 'materials' && counts.materials > 0) return String(counts.materials);
    if (id === 'flashcards' && counts.flashcards > 0) return String(counts.flashcards);
    if (id === 'quizzes' && counts.quizzes > 0) return String(counts.quizzes);
    return null;
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F172A] border-r border-slate-800/80 w-64 shrink-0">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => {
            onSelectSection('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
        >
          <BookOpen className="w-5 h-5 text-blue-400 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
            StudyAI
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-slate-400 hover:text-slate-100 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary Workspace">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const countText = getCountLabel(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-blue-600/15 text-blue-300 border border-blue-500/25'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {countText && (
                <span className="font-mono-tabular text-xs text-slate-400 pl-2">{countText}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <button
          type="button"
          onClick={onExportJson}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-slate-50 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Export JSON Backup
        </button>

        {!authReady ? (
          <div className="h-12 bg-slate-900/60 rounded-lg animate-pulse" />
        ) : user ? (
          <div className="pt-2 space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Student'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-200 shrink-0">
                  {(user.displayName || user.email || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-100 truncate">
                  {user.displayName || 'Student'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">Cloud Firestore Synced</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-slate-50 border border-slate-800 hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="pt-1 space-y-2">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Local JSON storage active. Sign in to sync across devices.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              Sign in with Google
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0 shrink-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
