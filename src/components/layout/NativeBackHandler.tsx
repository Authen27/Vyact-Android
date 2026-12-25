import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App } from '@capacitor/app';
import { useStore } from '../../store';
import { appHandlesBack, backAction, historyIndex, HOME_ROUTE, isOverlayOpen, pressEscape } from '../../lib/nativeBack';

// ANDROID (fork-only, 16 Dec 2026) — the hardware Back button and back gesture. Mounted once at the router root
// (main.tsx), so it also covers full-screen forms, which render outside Layout. Renders nothing.
//   Pip open → FloatingTools closes it · a sheet/menu/form open → it closes (Escape) · else one step back ·
//   no history → Home · Home with nothing open → Back goes to Android (predictive back-to-home, app to background).
export default function NativeBackHandler() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const path = useRef(pathname);
  path.current = pathname;

  useEffect(() => {
    const handle = App.addListener('backButton', () => {
      const action = backAction({
        askOpen: useStore.getState().askOpen,
        overlayOpen: isOverlayOpen(),
        historyIndex: historyIndex(),
        pathname: path.current,
      });
      if (action === 'close-overlay') pressEscape();
      else if (action === 'history-back') window.history.back();
      else if (action === 'go-home') navigate(HOME_ROUTE, { replace: true });
      else if (action === 'leave-app') void App.minimizeApp(); // only reached if the hand-off below lagged
    });
    return () => { void handle.then(h => h.remove()); };
  }, [navigate]);

  // Hand Back to Android on Home when nothing is open, and take it back as soon as something opens. Off Home the app
  // always handles it, so the DOM is only watched on Home.
  useEffect(() => {
    let enabled: boolean | null = null;
    const sync = () => {
      const want = appHandlesBack({ askOpen: useStore.getState().askOpen, overlayOpen: isOverlayOpen(), pathname });
      if (want === enabled) return;
      enabled = want;
      void App.toggleBackButtonHandler({ enabled: want });
    };
    sync();
    if (pathname !== HOME_ROUTE) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(timer); timer = setTimeout(sync, 50); };
    const observer = new MutationObserver(soon);
    observer.observe(document.body, { childList: true, subtree: true });
    const unsubscribe = useStore.subscribe((s, prev) => { if (s.askOpen !== prev.askOpen) sync(); });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      unsubscribe();
      if (enabled === false) void App.toggleBackButtonHandler({ enabled: true });
    };
  }, [pathname]);

  return null;
}
