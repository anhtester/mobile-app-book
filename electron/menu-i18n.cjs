// Nhãn menu cửa sổ và hộp thoại native, đổi theo ngôn ngữ đang chọn trong app (vi / en).
const LABELS = {
  en: {
    file: 'File',
    reload: 'Reload',
    exit: 'Exit',
    closeWindow: 'Close window',
    quit: 'Quit Book AnhTester',
    edit: 'Edit',
    view: 'View',
    zoomLevel: 'Interface scale',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomReset: 'Reset to 100%',
    fullscreen: 'Toggle full screen',
    devtools: 'Developer tools',
    help: 'Help',
    website: 'Open book.anhtester.com',
    apiDocs: 'API documentation (Swagger)',
    about: 'About Book AnhTester',
    version: 'Version',
  },
  vi: {
    file: 'Tệp',
    reload: 'Tải lại',
    exit: 'Thoát',
    closeWindow: 'Đóng cửa sổ',
    quit: 'Thoát Book AnhTester',
    edit: 'Sửa',
    view: 'Xem',
    zoomLevel: 'Tỉ lệ giao diện',
    zoomIn: 'Phóng to',
    zoomOut: 'Thu nhỏ',
    zoomReset: 'Về 100%',
    fullscreen: 'Bật / tắt toàn màn hình',
    devtools: 'Công cụ cho nhà phát triển',
    help: 'Trợ giúp',
    website: 'Mở book.anhtester.com',
    apiDocs: 'Tài liệu API (Swagger)',
    about: 'Giới thiệu Book AnhTester',
    version: 'Phiên bản',
  },
};

function t(language, key) {
  return (LABELS[language] ?? LABELS.en)[key] ?? LABELS.en[key] ?? key;
}

module.exports = { t };
