import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function checkIsFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

function checkIsPortraitMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const isTouchOrNarrow =
    window.innerWidth < 900 ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches;
  const isPortrait = window.innerHeight > window.innerWidth;
  return isTouchOrNarrow && isPortrait;
}

function checkIsShortLandscape(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
}

export function useViewportControls() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => checkIsFullscreen());
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => checkIsPortraitMobile());
  const [isShortLandscape, setIsShortLandscape] = useState<boolean>(() => checkIsShortLandscape());

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(checkIsFullscreen());
    const onResize = () => {
      setIsPortraitMobile(checkIsPortraitMobile());
      setIsShortLandscape(checkIsShortLandscape());
    };

    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as FullscreenDocument;
    const el = document.documentElement as FullscreenElement;

    try {
      if (checkIsFullscreen()) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      }
    } catch {
      // Ignore fullscreen denial errors
    }
  }, []);

  const enterFullscreenAndRotate = useCallback(async () => {
    const el = document.documentElement as FullscreenElement;
    try {
      if (!checkIsFullscreen()) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      }
      const orientation = screen.orientation as
        | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
        | undefined;
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // Some browsers (e.g. iOS Safari) disallow programmatic orientation lock; user rotates manually
    }
  }, []);

  return {
    isFullscreen,
    isPortraitMobile,
    isShortLandscape,
    toggleFullscreen,
    enterFullscreenAndRotate,
  };
}
