import { memo, useCallback, type KeyboardEvent } from 'react';
import { CheckSquare, Clock, GitCompare, IndianRupee } from 'lucide-react';

export type WorkspaceTab = 'schedule' | 'budget' | 'checklist' | 'diff';

export interface WorkspaceTabItem {
  id: WorkspaceTab;
  label: string;
  badge: string;
}

interface WorkspaceTabBarProps {
  tabs: WorkspaceTabItem[];
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}

/**
 * Memoized WAI-ARIA compliant tablist supporting ArrowLeft, ArrowRight, Home, and End navigation.
 */
export const WorkspaceTabBar = memo(function WorkspaceTabBar({
  tabs,
  activeTab,
  onSelectTab,
}: WorkspaceTabBarProps) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const currentIdx = tabs.findIndex((t) => t.id === activeTab);
      if (currentIdx === -1) return;
      let nextIdx = currentIdx;
      if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      else return;
      e.preventDefault();
      const nextTab = tabs[nextIdx];
      onSelectTab(nextTab.id);
      document.getElementById(`tab-${nextTab.id}`)?.focus();
    },
    [activeTab, onSelectTab, tabs]
  );

  return (
    <div
      role="tablist"
      aria-label="Verified event plan sections"
      onKeyDown={handleKeyDown}
      className="no-print mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3"
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            tabIndex={selected ? 0 : -1}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            onClick={() => onSelectTab(tab.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              selected
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {tab.id === 'schedule' && <Clock className="h-4 w-4" aria-hidden="true" />}
            {tab.id === 'budget' && <IndianRupee className="h-4 w-4" aria-hidden="true" />}
            {tab.id === 'checklist' && <CheckSquare className="h-4 w-4" aria-hidden="true" />}
            {tab.id === 'diff' && <GitCompare className="h-4 w-4" aria-hidden="true" />}
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                selected ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
              }`}
            >
              {tab.badge}
            </span>
          </button>
        );
      })}
    </div>
  );
});
