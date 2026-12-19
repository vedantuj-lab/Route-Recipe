import { Menu, X } from 'lucide-react';
import { useState } from 'react';

export type RouteView =
  | 'overview'
  | 'analyze'
  | 'review'
  | 'results'
  | 'models'
  | 'reports'
  | 'report'
  | 'privacy';

interface TopNavProps {
  activeView: RouteView;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS: Array<{ label: string; view: RouteView; path: string }> = [
  { label: 'Overview', view: 'overview', path: '/' },
  { label: 'Analyze', view: 'analyze', path: '/analyze' },
  { label: 'Review', view: 'review', path: '/review' },
  { label: 'Results', view: 'results', path: '/results' },
  { label: 'Models', view: 'models', path: '/models' },
];

export function TopNav({ activeView, onNavigate }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
        >
          RouteReceipt
        </a>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.view ||
              ((activeView === 'report' || activeView === 'reports') && item.view === 'results');
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.path);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 ${
                  isActive
                    ? 'text-slate-900 border-blue-700 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLinkClick('/analyze')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Analyze Spend
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {[
            ...NAV_ITEMS,
            { label: 'Saved Reports', view: 'reports' as RouteView, path: '/reports' },
            { label: 'Privacy', view: 'privacy' as RouteView, path: '/privacy' },
          ].map((item) => {
            const isActive = activeView === item.view;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.path);
                }}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium min-h-[44px] flex items-center ${
                  isActive
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleLinkClick('/analyze')}
              className="w-full py-2.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Analyze Spend
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
