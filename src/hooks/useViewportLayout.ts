import { useEffect, useState } from 'react';

export type ViewportMode = 'mobile' | 'tablet' | 'desktop';

const MOBILE_QUERY = '(max-width: 767px)';
const DESKTOP_QUERY = '(min-width: 1024px)';

function getCurrentViewportMode(): ViewportMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'desktop';
  }
  if (window.matchMedia(MOBILE_QUERY).matches) {
    return 'mobile';
  }
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    return 'desktop';
  }
  return 'tablet';
}

export function useViewportLayout() {
  const [viewportMode, setViewportMode] = useState<ViewportMode>(getCurrentViewportMode);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mobileMql = window.matchMedia(MOBILE_QUERY);
    const desktopMql = window.matchMedia(DESKTOP_QUERY);

    const handleChange = () => {
      setViewportMode(getCurrentViewportMode());
    };

    handleChange();

    if (typeof mobileMql.addEventListener === 'function') {
      mobileMql.addEventListener('change', handleChange);
      desktopMql.addEventListener('change', handleChange);
      return () => {
        mobileMql.removeEventListener('change', handleChange);
        desktopMql.removeEventListener('change', handleChange);
      };
    }

    // Legacy Safari fallback
    mobileMql.addListener(handleChange);
    desktopMql.addListener(handleChange);
    return () => {
      mobileMql.removeListener(handleChange);
      desktopMql.removeListener(handleChange);
    };
  }, []);

  return {
    viewportMode,
    isMobile: viewportMode === 'mobile',
    isTablet: viewportMode === 'tablet',
    isDesktop: viewportMode === 'desktop',
  };
}
