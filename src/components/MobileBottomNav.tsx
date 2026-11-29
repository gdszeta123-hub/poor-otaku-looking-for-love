import { Award, BookOpen, Globe, MessageSquare, User } from 'lucide-react';
import type { AppView } from './TopBar';

interface MobileBottomNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

const MOBILE_TABS: {
  id: AppView;
  label: string;
  Icon: typeof MessageSquare;
}[] = [
  { id: 'arena', label: '演练', Icon: MessageSquare },
  { id: 'profile', label: '档案', Icon: User },
  { id: 'achievements', label: '成就', Icon: Award },
  { id: 'intel', label: '情报', Icon: Globe },
  { id: 'skills', label: '知识包', Icon: BookOpen },
];

export function MobileBottomNav({ activeView, onSelectView }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="移动端底部导航"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E4E7EC] pb-safe"
    >
      <div className="grid grid-cols-5 h-[52px]">
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                isActive ? 'text-[#2554C7]' : 'text-[#64748B] active:text-[#111827]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.25 : 1.8} />
              <span className="text-[10px] font-medium leading-none tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
