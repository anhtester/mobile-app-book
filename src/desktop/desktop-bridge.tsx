import { useTranslation } from 'react-i18next';
import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Fade from '@mui/material/Fade';

import { desktop, toPercent } from './desktop';

// ----------------------------------------------------------------------

/**
 * Gắn một lần ở gốc app, chỉ chạy ở bản desktop:
 * - báo ngôn ngữ đang chọn cho main process để menu cửa sổ / hộp thoại native đổi vi ⇄ en theo app;
 * - hiện số % ở giữa màn hình khoảng 1 giây mỗi khi tỉ lệ giao diện đổi
 *   (`id="zoom-indicator"`, `role="status"`), giống bong bóng zoom của trình duyệt.
 */
export function DesktopBridge() {
  const { i18n } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [percent, setPercent] = useState(100);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    desktop?.setLanguage(i18n.language);
  }, [i18n.language]);

  useEffect(() => {
    if (!desktop) return undefined;
    const off = desktop.zoom.onChange((factor) => {
      setPercent(toPercent(factor));
      setVisible(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(false), 1200);
    });
    return () => {
      off();
      clearTimeout(timer.current);
    };
  }, []);

  if (!desktop) return null;

  return (
    <Fade in={visible} unmountOnExit>
      <Box
        id="zoom-indicator"
        data-testid="zoom-indicator"
        role="status"
        aria-live="polite"
        sx={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: (theme) => theme.zIndex.tooltip + 1,
          px: 3,
          py: 1.5,
          borderRadius: 2,
          bgcolor: 'rgba(22, 28, 36, 0.8)',
          color: 'common.white',
          fontSize: 28,
          fontWeight: 700,
          pointerEvents: 'none',
        }}
      >
        {`${percent}%`}
      </Box>
    </Fade>
  );
}
