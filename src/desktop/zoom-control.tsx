import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Slider from '@mui/material/Slider';
import Popover from '@mui/material/Popover';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import { desktop, toPercent, useDesktopZoom } from './desktop';

// ----------------------------------------------------------------------

/**
 * Nút "Tỉ lệ giao diện" trên thanh đầu trang, chỉ có ở bản desktop (giống Settings > Interface scale
 * của Telegram Desktop): phóng to / thu nhỏ chữ và cả giao diện từ 80% đến 200%, mỗi nấc 10%.
 * Đổi ở đây, bằng menu Xem, phím tắt Ctrl + / − / 0 hay Ctrl + lăn chuột đều dùng chung một giá trị
 * (main process giữ và lưu lại cho lần mở sau).
 *
 * Locator cố định cho test (`id` = AutomationId trong Appium WinCore, trùng `data-testid`):
 * `zoom-button` (thuộc tính `data-zoom` = % hiện tại), `zoom-panel`, `zoom-out`, `zoom-slider`,
 * `zoom-in`, `zoom-value`, `zoom-reset`.
 */
export function ZoomControl() {
  const { t } = useTranslation();
  const info = useDesktopZoom();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // % đang kéo trên thanh trượt: chỉ áp dụng khi thả chuột, tránh giao diện co giãn liên tục dưới con trỏ
  const [draft, setDraft] = useState<number | null>(null);

  if (!desktop || !info) return null;

  const bridge = desktop;
  const current = toPercent(info.factor);
  const percent = draft ?? current;
  const mod = bridge.platform === 'darwin' ? '⌘' : 'Ctrl';

  return (
    <>
      <Button
        id="zoom-button"
        data-testid="zoom-button"
        data-zoom={current}
        size="small"
        variant="outlined"
        color="inherit"
        aria-label={t('desktop.zoom.button', { value: current })}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
        startIcon={<Iconify icon="solar:magnifier-zoom-in-bold" width={18} />}
        sx={{
          minWidth: 0,
          minHeight: 34,
          px: 1.25,
          fontWeight: 700,
          '& .MuiButton-startIcon': { mr: 0.5 },
        }}
      >
        {`${current}%`}
      </Button>

      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 0.5 } } }}
      >
        <Box
          id="zoom-panel"
          data-testid="zoom-panel"
          role="dialog"
          aria-labelledby="zoom-title"
          sx={{ p: 2.5, width: 340, maxWidth: 'calc(100vw - 32px)' }}
        >
          <Typography id="zoom-title" variant="subtitle1" sx={{ fontWeight: 700 }}>
            {t('desktop.zoom.title')}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            {t('desktop.zoom.description')}
          </Typography>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 2 }}>
            <IconButton
              id="zoom-out"
              data-testid="zoom-out"
              aria-label={t('desktop.zoom.zoomOut')}
              disabled={info.factor <= info.min}
              onClick={() => bridge.zoom.zoomOut()}
            >
              <Iconify icon="eva:minus-fill" />
            </IconButton>

            <Slider
              value={percent}
              min={toPercent(info.min)}
              max={toPercent(info.max)}
              step={toPercent(info.step)}
              marks
              valueLabelDisplay="auto"
              valueLabelFormat={(value) => `${value}%`}
              onChange={(_, value) => setDraft(value as number)}
              onChangeCommitted={(_, value) => {
                bridge.zoom.set((value as number) / 100).finally(() => setDraft(null));
              }}
              slotProps={{
                input: {
                  id: 'zoom-slider',
                  'aria-label': t('desktop.zoom.title'),
                  // data-* không có trong kiểu của slotProps.input nhưng vẫn ra DOM
                  ...({ 'data-testid': 'zoom-slider' } as object),
                },
              }}
            />

            <IconButton
              id="zoom-in"
              data-testid="zoom-in"
              aria-label={t('desktop.zoom.zoomIn')}
              disabled={info.factor >= info.max}
              onClick={() => bridge.zoom.zoomIn()}
            >
              <Iconify icon="eva:plus-fill" />
            </IconButton>
          </Stack>

          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 1.5 }}
          >
            {/* role="status" để UI Automation có phần tử mang AutomationId; aria-label làm Name (status không lấy chữ bên trong) */}
            <Typography
              id="zoom-value"
              data-testid="zoom-value"
              role="status"
              aria-label={`${percent}%`}
              variant="h5"
              component="p"
            >
              {`${percent}%`}
            </Typography>
            <Button
              id="zoom-reset"
              data-testid="zoom-reset"
              size="small"
              variant="outlined"
              disabled={info.factor === info.default}
              startIcon={<Iconify icon="solar:restart-bold" width={18} />}
              onClick={() => bridge.zoom.reset()}
            >
              {t('desktop.zoom.reset')}
            </Button>
          </Stack>

          <Typography variant="caption" component="p" sx={{ color: 'text.secondary', mt: 1.5 }}>
            {t('desktop.zoom.shortcuts', { mod })}
          </Typography>
        </Box>
      </Popover>
    </>
  );
}
