import { useState, useEffect } from 'react';

// ----------------------------------------------------------------------
// Bản desktop (Electron): `electron/preload.cjs` gắn `window.bookDesktop` trước khi React chạy.
// Trên web / Android / iOS không có đối tượng này ⇒ mọi thành phần desktop tự ẩn.
// ----------------------------------------------------------------------

export type DesktopZoomInfo = {
  factor: number;
  min: number;
  max: number;
  step: number;
  default: number;
};

export type DesktopBridge = {
  platform: string;
  info: () => Promise<{ version: string; platform: string; apiOrigin: string }>;
  setLanguage: (lang: string) => void;
  zoom: {
    get: () => Promise<DesktopZoomInfo>;
    set: (factor: number) => Promise<number>;
    zoomIn: () => Promise<number>;
    zoomOut: () => Promise<number>;
    reset: () => Promise<number>;
    onChange: (callback: (factor: number) => void) => () => void;
  };
};

declare global {
  interface Window {
    bookDesktop?: DesktopBridge;
  }
}

export const desktop: DesktopBridge | undefined =
  typeof window !== 'undefined' ? window.bookDesktop : undefined;

export const isDesktop = !!desktop;

/** % hiển thị của một hệ số zoom: 1.2 → 120 */
export const toPercent = (factor: number) => Math.round(factor * 100);

/** Tỉ lệ giao diện hiện tại, cập nhật khi đổi bằng phím tắt, menu, Ctrl + lăn chuột hoặc thanh trượt */
export function useDesktopZoom() {
  const [info, setInfo] = useState<DesktopZoomInfo | null>(null);

  useEffect(() => {
    if (!desktop) return undefined;
    let alive = true;
    desktop.zoom.get().then((value) => alive && setInfo(value));
    const off = desktop.zoom.onChange((factor) =>
      setInfo((prev) => (prev ? { ...prev, factor } : prev))
    );
    return () => {
      alive = false;
      off();
    };
  }, []);

  return info;
}
