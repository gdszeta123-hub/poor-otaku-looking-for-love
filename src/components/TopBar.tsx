import { Settings2 } from 'lucide-react';

export type AppView = 'arena' | 'profile' | 'achievements' | 'intel' | 'skills' | 'api-config';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onStartNewDrill: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'arena', label: '模拟演练场' },
  { id: 'profile', label: '个人档案' },
  { id: 'achievements', label: '成就中心' },
  { id: 'intel', label: '联网情报' },
  { id: 'skills', label: '军师知识包' },
];

export function TopBar({ activeView, onSelectView, onStartNewDrill }: TopBarProps) {
  const isApiActive = activeView === 'api-config';

  return (
    <header
      data-app-topbar
      className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] shrink-0"
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-12 md:h-16 flex items-center justify-between gap-2 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('arena')}
          className="h-10 md:min-h-[44px] inline-flex items-center font-display text-[15px] md:text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2554C7] rounded"
        >
          同频演练室
        </button>

        {/* Zone 2: Clean Single-Line Nav Links (Desktop only; mobile uses bottom tab bar) */}
        <nav
          aria-label="主导航"
          className="hidden md:flex items-center gap-5 lg:gap-7 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2554C7] rounded ${
                  isActive
                    ? 'text-[#111827]'
                    : 'text-[#526071] hover:text-[#111827]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#2554C7]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action (+ mobile-only API Config shortcut) */}
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSelectView(isApiActive ? 'arena' : 'api-config')}
            className={`md:hidden inline-flex items-center justify-center gap-1 px-2.5 h-8 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isApiActive
                ? 'bg-[#EEF3FC] border-[#2554C7] text-[#1D429E]'
                : 'bg-white border-[#D0D5DD] text-[#344054] active:bg-[#F8FAFC]'
            }`}
            aria-label="打开 API 配置中心"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>API</span>
          </button>

          <button
            type="button"
            onClick={onStartNewDrill}
            className="px-3 md:px-4 h-8 md:h-auto md:py-2 text-xs md:text-sm font-medium text-white bg-[#2554C7] hover:bg-[#1E44A5] active:bg-[#193A8E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2554C7]"
          >
            <span className="md:hidden">新建</span>
            <span className="hidden md:inline">新建演练</span>
          </button>
        </div>
      </div>
    </header>
  );
}
