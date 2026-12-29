import React, { useState } from 'react';
import {
  BarChart3,
  BedDouble,
  BookmarkCheck,
  Bot,
  Calculator,
  Compass,
  GitCompareArrows,
  Home,
  MapPin,
  Menu,
  Moon,
  Mountain,
  PlaneTakeoff,
  Scale,
  Sparkles,
  Sun,
  TentTree,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { NavigationPage } from '../types/travel';

interface NavGroup {
  label: string;
  items: {
    id: NavigationPage;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Explore & Plan',
    items: [
      { id: 'dashboard', label: 'Home', icon: Home },
      { id: 'recommendations', label: 'Smart Discovery', icon: Sparkles },
      { id: 'destinations', label: 'Explore Destinations', icon: Mountain },
      { id: 'trek-planner', label: 'Trek Planner', icon: TentTree },
      { id: 'planner', label: 'AI Trip Planner', icon: Compass },
      { id: 'explorer', label: 'Maps & Local Explorer', icon: MapPin },
    ],
  },
  {
    label: 'Budget & Compare',
    items: [
      { id: 'compare', label: 'Compare Trips', icon: Scale },
      { id: 'budget', label: 'Budget Planner', icon: Calculator },
      { id: 'packages', label: 'Package Comparison', icon: GitCompareArrows },
      { id: 'stays', label: 'Hotels & Stays', icon: BedDouble },
      { id: 'transport', label: 'Transport Comparison', icon: PlaneTakeoff },
    ],
  },
  {
    label: 'Workspace & AI',
    items: [
      { id: 'my-trips', label: 'My Trips', icon: BookmarkCheck },
      { id: 'analytics', label: 'Expense Analytics', icon: BarChart3 },
      { id: 'assistant', label: 'AI Travel Assistant', icon: Bot },
    ],
  },
];

const PAGE_TITLES: Record<NavigationPage, { title: string; section: string }> = {
  dashboard: { section: 'Explore & Plan', title: 'Home' },
  recommendations: { section: 'Explore & Plan', title: 'Smart Discovery' },
  destinations: { section: 'Explore & Plan', title: 'Explore Destinations' },
  'trek-planner': { section: 'Explore & Plan', title: 'Trek Planner' },
  planner: { section: 'Explore & Plan', title: 'AI Trip Planner' },
  explorer: { section: 'Explore & Plan', title: 'Maps & Local Explorer' },
  compare: { section: 'Budget & Compare', title: 'Compare Trips' },
  budget: { section: 'Budget & Compare', title: 'Budget Planner' },
  packages: { section: 'Budget & Compare', title: 'Package Comparison' },
  stays: { section: 'Budget & Compare', title: 'Hotels & Stays' },
  transport: { section: 'Budget & Compare', title: 'Transport Comparison' },
  'my-trips': { section: 'Workspace & AI', title: 'My Trips' },
  analytics: { section: 'Workspace & AI', title: 'Expense Analytics' },
  assistant: { section: 'Workspace & AI', title: 'AI Travel Assistant' },
};

interface AppShellProps {
  activePage: NavigationPage;
  onNavigate: (page: NavigationPage) => void;
  persistenceMode: 'local-demo' | 'firestore';
  activeHubName: string;
  activeDestinationName: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activePage,
  onNavigate,
  persistenceMode,
  activeHubName,
  activeDestinationName,
  theme,
  onToggleTheme,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: NavigationPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const pageMeta = PAGE_TITLES[activePage];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#14362B] dark:bg-[#0D161C] text-[#F2F1EC] dark:border-r dark:border-[#20303B]">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
        <button
          onClick={() => handleSelect('dashboard')}
          className="text-left focus-visible:outline-white rounded-md"
        >
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap block">
            AI Data Travel Planner
          </span>
          <span className="text-[11px] text-[#B7C9C1] dark:text-[#7FA4B5] block mt-0.5 whitespace-nowrap">
            Destinations & Trekking Engine
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#D4E0DA] hover:bg-white/10"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[11px] font-medium tracking-wide text-[#9BB3A8] dark:text-[#6D8B9B]">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white/14 dark:bg-[#193340] text-white'
                          : 'text-[#C8D7D0] dark:text-[#A9BCC7] hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive
                            ? 'text-[#E89158] dark:text-[#5CC8E0]'
                            : 'text-[#9BB3A8] dark:text-[#6E8B9B]'
                        }`}
                        strokeWidth={isActive ? 2.1 : 1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-white/10 text-xs text-[#B7C9C1] dark:text-[#8CA3B1] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#9BB3A8] dark:text-[#6D8B9B]">Destination</span>
          <span className="text-white font-medium truncate">{activeHubName}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#9BB3A8] dark:text-[#6D8B9B]">Active trek</span>
          <span className="text-[#E2EAE6] truncate">{activeDestinationName}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#9BB3A8] dark:text-[#6D8B9B]">Storage</span>
          <span className="text-[#D9E5DF] truncate">
            {persistenceMode === 'firestore' ? 'Firestore' : 'Local Demo'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F2] text-[#1C211E] transition-colors duration-200">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E5E3DC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#1C211E] hover:bg-[#EAE8E1]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#5C6560] whitespace-nowrap shrink-0">
                {pageMeta.section}
              </span>
              <span className="hidden sm:inline text-[#B8B5AA]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#1C211E] truncate">
                {pageMeta.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="h-9 px-3 rounded-lg border border-[#E5E3DC] bg-white text-[#1C211E] hover:bg-[#FAF9F6] inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[#E89158]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#14362B]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSelect('planner')}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 h-9 rounded-lg bg-[#14362B] text-white text-xs sm:text-sm font-medium hover:bg-[#1E4A3B] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#E89158] dark:text-[#5CC8E0]" />
              <span className="hidden sm:inline">AI Trip Planner</span>
              <span className="sm:hidden">Planner</span>
            </button>
          </div>
        </header>

        <main
          className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1400px] w-full mx-auto animate-view-enter"
          key={activePage}
        >
          {children}
        </main>

        <footer className="border-t border-[#E5E3DC] px-4 sm:px-6 lg:px-8 py-4 text-xs text-[#5C6560] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>AI Data Travel Planner · Destination & Trekking Decision-Support Platform</span>
          <span>
            Prices, operators, and stays shown as SAMPLE DATA estimates. Verify before booking.
          </span>
        </footer>
      </div>
    </div>
  );
}
