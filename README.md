## mobile-app-book

Book app is a mobile application for Android and iOS platforms (plus a desktop app for Windows and macOS) built by Anh Tester to Test Automation on mobile and desktop.

Web UI: https://book.anhtester.com/

API: https://book.anhtester.com/swagger

Tổng hợp mobile-app-demo: https://github.com/anhtester/mobile-app-demo

Tải APK Android: https://github.com/anhtester/mobile-app-book/releases/latest

Tải app desktop Windows: https://github.com/anhtester/mobile-app-book/releases/download/v1.0.0/Book-AnhTester-1.0.0-win-x64.exe

---

App "Book AnhTester" (quản lý sách, user, khuyến mãi, thể loại, giỏ hàng, đơn hàng) dùng để thực hành kiểm thử UI và mobile (Appium). App là **Hybrid**: giao diện React 19 + Vite + MUI chạy trong WebView, đóng gói Android/iOS bằng **Capacitor 7** (`appId: com.anhtester.book`) và Windows/macOS bằng **Electron** (mục 5). Bản build gọi API production `https://book.anhtester.com`.

## Tải APK cài sẵn (không cần build)

Chỉ cần luyện test Appium trên Android thì tải APK có sẵn, không phải cài Bun, JDK hay build:

- Bản mới nhất: [book-anhtester-1.0.0.apk](https://github.com/anhtester/mobile-app-book/releases/download/v1.0.0/book-anhtester-1.0.0.apk) (package `com.anhtester.book`, khoảng 7,5 MB)
- Ghi chú các thay đổi và các bản trước: [Releases](https://github.com/anhtester/mobile-app-book/releases)

Cài lên emulator hoặc điện thoại đang cắm (cần `adb`, xem [Yêu cầu](#1-yêu-cầu)):

```powershell
adb install -r book-anhtester-1.0.0.apk
```

**App desktop Windows 10/11 (64-bit):** tải [Book-AnhTester-1.0.0-win-x64.exe](https://github.com/anhtester/mobile-app-book/releases/download/v1.0.0/Book-AnhTester-1.0.0-win-x64.exe) (khoảng 120 MB) rồi chạy để cài. Bộ cài chưa ký số: SmartScreen cảnh báo thì bấm *More info* → *Run anyway*. Chi tiết ở [mục 5](#5-app-desktop-windows--macos-electron).

APK ký bằng debug keystore. Nếu báo `INSTALL_FAILED_UPDATE_INCOMPATIBLE` thì máy đang có bản `com.anhtester.book` ký bằng key khác: chạy `adb uninstall com.anhtester.book` rồi cài lại. Muốn sửa code hoặc build iOS thì làm theo các mục bên dưới.

## Mục lục

1. [Yêu cầu](#1-yêu-cầu)
2. [Clone và cài thư viện](#2-clone-và-cài-thư-viện)
3. [Build và chạy trên Android](#3-build-và-chạy-trên-android)
4. [Build và chạy trên iPhone (macOS)](#4-build-và-chạy-trên-iphone-macos)
5. [App desktop Windows / macOS (Electron)](#5-app-desktop-windows--macos-electron)
6. [Gợi ý cho Appium](#6-gợi-ý-cho-appium)
7. [Lỗi thường gặp](#7-lỗi-thường-gặp)

## 1. Yêu cầu

| Công cụ | Dùng cho | Ghi chú |
|---|---|---|
| [Git](https://git-scm.com) | Clone repo | |
| [Bun](https://bun.sh) | Cài thư viện, chạy mọi script | Windows: `powershell -c "irm bun.sh/install.ps1 \| iex"`; macOS/Linux: `curl -fsSL https://bun.sh/install \| bash`. Cài xong **mở lại terminal** |
| JDK **21** | Build APK | Capacitor 7 bắt buộc JDK 21 (JDK 17 báo `invalid source release: 21`) |
| Android Studio + Android SDK | Build APK, emulator, `adb` | Đặt biến môi trường `ANDROID_HOME` (VD `C:\Users\<user>\AppData\Local\Android\Sdk`), thêm `platform-tools` và `emulator` vào `PATH`. App chạy trên Android **6.0 (API 23)** trở lên |
| macOS + Xcode + CocoaPods | Build iOS | Chỉ build iOS được trên Mac. App chạy trên **iOS 14.0** trở lên |

Kiểm nhanh:

```powershell
bun --version
```

```powershell
java -version
```

```powershell
adb version
```

## 2. Clone và cài thư viện

```powershell
git clone https://github.com/anhtester/mobile-app-book.git
```

```powershell
cd mobile-app-book; bun install
```

## 3. Build và chạy trên Android

### 3.1 Bật emulator (hoặc cắm điện thoại thật)

Tạo máy ảo trong Android Studio (*Device Manager → Create Virtual Device*), rồi bật từ Android Studio hoặc bằng lệnh (thay `<tên AVD>`):

```powershell
& "$env:ANDROID_HOME\emulator\emulator.exe" -avd <tên AVD>
```

Điện thoại thật: bật *Tuỳ chọn nhà phát triển → Gỡ lỗi USB* rồi cắm cáp. Lệnh dưới phải liệt kê được thiết bị:

```powershell
adb devices
```

### 3.2 Build web + đồng bộ sang Android

```powershell
bun run build:android
```

Lệnh này chạy `vite build` (ra thư mục `dist/`) rồi `cap sync android` (chép `dist/` vào project Android).

Build dừng nếu code có lỗi ESLint hoặc TypeScript (do `vite-plugin-checker`). Kiểm trước bằng:

```powershell
bunx eslint "src/**/*.{ts,tsx}"; bunx tsc --noEmit
```

### 3.3 Cách nhanh: bản debug

```powershell
cd android; .\gradlew.bat assembleDebug; cd ..
```

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

Bản debug có package `com.anhtester.book.local`, tên **Book Local**, icon nền cam, nên cài **cạnh** bản production mà không đè lên nhau. Mở app:

```powershell
adb shell am start -n com.anhtester.book.local/com.anhtester.book.MainActivity
```

### 3.4 Bản release (package `com.anhtester.book`)

```powershell
cd android; .\gradlew.bat assembleRelease; cd ..
```

File ra là `android\app\build\outputs\apk\release\app-release-unsigned.apk`, phải ký mới cài được. Ký bằng debug keystore có sẵn trên máy đã cài Android Studio (build-tools `36.0.0`, đổi theo phiên bản máy bạn có trong `%ANDROID_HOME%\build-tools`):

```powershell
$bt = "$env:ANDROID_HOME\build-tools\36.0.0"; & "$bt\zipalign.exe" -p -f 4 android\app\build\outputs\apk\release\app-release-unsigned.apk book-release.apk; & "$bt\apksigner.bat" sign --ks "$env:USERPROFILE\.android\debug.keystore" --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey book-release.apk
```

```powershell
adb install -r book-release.apk
```

```powershell
adb shell am start -n com.anhtester.book/.MainActivity
```

Bản ký bằng debug keystore **không** đưa lên Google Play được; phát hành thật cần tạo keystore riêng và khai `signingConfigs.release` trong `android/app/build.gradle`.

> macOS/Linux: dùng `./gradlew` thay `.\gradlew.bat`, đường dẫn dùng `/`.

### 3.5 Mở bằng Android Studio (tuỳ chọn)

```powershell
bunx cap open android
```

Chọn thiết bị rồi bấm **Run** là Android Studio tự build và cài bản debug.

### 3.6 Live reload: sửa code thấy ngay trên emulator

Bình thường mỗi lần sửa code phải build lại APK. Với live reload, app trên emulator tải giao diện thẳng từ web dev chạy trên máy tính, nên sửa file trong `src/` rồi lưu là app tự tải lại. Cách này chỉ dùng cho **emulator** vì `10.0.2.2` là địa chỉ của máy tính khi nhìn từ emulator.

Terminal 1, bật web dev ở cổng 3040 và để nguyên:

```powershell
bun run dev:live
```

Terminal 2, trỏ app về web dev rồi build và cài bản debug:

```powershell
bun run sync:android:live
```

```powershell
cd android; .\gradlew.bat assembleDebug; cd ..
```

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk; adb shell am start -n com.anhtester.book.local/com.anhtester.book.MainActivity
```

Web dev gọi API nào là do file `.env`:

| `.env` | Web dev gọi |
|---|---|
| Không có file `.env`, hoặc file không có dòng `VITE_API_URL` | API production `https://book.anhtester.com` (mặc định khi mới clone) |
| `VITE_API_URL=` để rỗng (chép từ `.env.example`) | `/api` qua proxy Vite sang backend chạy local ở `http://localhost:4566` |

> **Xong live reload phải đóng gói lại.** `sync:android:live` ghi địa chỉ `http://10.0.2.2:3040` vào cấu hình Capacitor trong project Android, và cả bản debug lẫn release đều đọc cấu hình đó. Trước khi build APK để cài hoặc gửi người khác, chạy lại `bun run build:android`. Nếu quên, app sẽ báo *Webpage not available* khi không có web dev chạy.

### 3.7 Đổi phiên bản khi ra bản mới

Sửa trong `android/app/build.gradle`, mục `defaultConfig`:

```gradle
versionCode 2          // số nguyên, mỗi bản mới phải lớn hơn bản trước
versionName "1.0.1"    // chuỗi hiện cho người dùng
```

Android không cho cài đè bản có `versionCode` nhỏ hơn bản đang có trên máy (lỗi `INSTALL_FAILED_VERSION_DOWNGRADE`). Bản debug tự thêm đuôi `-local` vào `versionName`.

Sau đó build lại (`bun run build:android` rồi làm như mục 3.4) và đặt tên file APK theo phiên bản, ví dụ `book-anhtester-1.0.1.apk`. iOS đổi phiên bản trong Xcode (mục 4).

## 4. Build và chạy trên iPhone (macOS)

Chỉ làm được trên Mac có Xcode, Command Line Tools (`xcode-select --install`), CocoaPods (`brew install cocoapods`) và Bun.

```bash
bun install                  # bắt buộc trước pod install: Podfile trỏ vào node_modules
bun run build:ios            # vite build + cap sync ios
cd ios/App && pod install && cd ../..
bunx cap open ios            # mở ios/App/App.xcworkspace (KHÔNG mở .xcodeproj)
```

Trong Xcode: target **App** → *Signing & Capabilities* → chọn **Team**, đổi Bundle Identifier nếu Apple ID của bạn báo trùng → chọn simulator hoặc iPhone → **Run**.

- iPhone thật lần đầu: bật **Developer Mode** (Cài đặt → Quyền riêng tư & Bảo mật). Dùng Apple ID miễn phí thì vào Cài đặt → Cài đặt chung → Quản lý VPN & thiết bị → tin cậy chứng chỉ nhà phát triển (app chạy được 7 ngày).
- Simulator hoặc iPhone phải chạy **iOS 14.0** trở lên.
- Sửa code xong: chạy lại `bun run build:ios` rồi Run (chỉ cần `pod install` lại khi thêm/đổi plugin Capacitor).
- Live reload trên simulator: chạy `bun run dev:live` (để nguyên terminal đó), rồi ở terminal khác chạy `bun run sync:ios:live` và bấm Run trong Xcode. App tải giao diện từ `http://localhost:3040`, cách chọn API giống mục 3.6. Xong nhớ chạy lại `bun run build:ios` trước khi build bản để cài.
- Đổi phiên bản: target **App** → *General* → *Identity*, sửa **Version** (giống `versionName` của Android, VD `1.0.1`) và **Build** (số nguyên tăng dần, giống `versionCode`).
- Menu "Exit app" chỉ có trên Android (Apple không cho app tự thoát).

## 5. App desktop Windows / macOS (Electron)

Cùng giao diện React với app mobile, đóng gói thành app desktop bằng Electron để luyện **Appium 4 + driver WinCore** (Windows) hoặc Mac2 (macOS). Code riêng của desktop nằm ở `electron/` (main process, preload, nhãn menu) và `src/desktop/` (nút tỉ lệ giao diện); trên Android / iOS / web các phần này tự ẩn.

### 5.1 Chạy thử từ source

```powershell
bun install
bun run desktop              # vite build rồi mở app Electron (lần đầu tự tải Electron ~100 MB)
```

Sửa giao diện thấy ngay: terminal 1 chạy `bun run dev`, terminal 2 chạy `bun run desktop:dev`. Ở chế độ này `/api` đi qua proxy Vite sang backend local `localhost:4566`.

Bản build gọi API production. Muốn trỏ sang backend khác: `bunx electron . --api-url=http://localhost:4566` (hoặc biến môi trường `BOOK_API_URL`). App gọi `/api` qua main process nên **không cần bật CORS** cho app desktop.

### 5.2 Build bản cài

| Nền tảng | Lệnh (chạy trên đúng hệ điều hành đó) | Kết quả trong `release/` |
|---|---|---|
| Windows | `bun run desktop:dist:win` | `Book-AnhTester-<version>-win-x64.exe` (bộ cài) và `win-unpacked/Book AnhTester.exe` (chạy luôn, không cần cài) |
| macOS | `bun run desktop:dist:mac` | `Book-AnhTester-<version>-mac-universal.dmg` (chạy cả chip Intel lẫn Apple Silicon) |

**Phát hành bản mới (để app đã cài tự cập nhật):** tăng `"version"`, chạy `bun run desktop:dist:win`, rồi tải **cả ba file** trong `release/` lên release *Latest* trên GitHub: `Book-AnhTester-<version>-win-x64.exe`, file `.exe.blockmap` cùng tên và `latest.yml`. App đọc `latest.yml` của release *Latest* (`electron-builder.yml` → `publish`) để biết có bản mới không. Thiếu `latest.yml` thì app báo không kiểm tra được.

Phiên bản app desktop lấy từ `"version"` trong `package.json` (hiện `1.0.0`, khớp `versionName` của APK Android). Ra bản mới thì tăng số này cùng lúc với Android (mục 3.7) và iOS.

Bản cài **chưa ký số**:
- Windows: SmartScreen cảnh báo → bấm *More info* → *Run anyway*. Cài vào `%LOCALAPPDATA%\Programs\Book AnhTester\`.
- macOS: ký ad-hoc. Máy khác mở lần đầu bị Gatekeeper chặn → chuột phải vào app → *Open*, hoặc chạy `xattr -cr "/Applications/Book AnhTester.app"`.

### 5.3 Tính năng riêng của bản desktop

- **Tỉ lệ giao diện** kiểu Telegram: 80% → 200%, mỗi nấc 10%. Đổi bằng nút `100%` trên thanh đầu trang (bảng có nút −, thanh trượt, nút +, *Reset to 100%*), phím tắt `Ctrl +` / `Ctrl −` / `Ctrl 0` (macOS dùng `⌘`), `Ctrl` + lăn chuột, hoặc menu **View**. App nhớ tỉ lệ cho lần mở sau.
- **Menu cửa sổ** File / Edit / View / Help đổi ngôn ngữ vi ⇄ en theo app. *Help → About* mở hộp thoại native.
- **Cập nhật phiên bản** (Windows, bản đã cài): mở app khoảng 8 giây là tự kiểm tra ngầm, chỉ báo khi có bản mới. Kiểm tra tay ở *Help → Check for updates…*. Có bản mới thì chọn *Download and install*, tải xong chọn *Restart now* (hoặc *Later*: tự cài khi thoát app). macOS và bản chạy từ source so phiên bản với release *Latest* trên GitHub: có bản mới thì báo và mở trang tải (tự cài trên Mac cần ký Apple Developer ID). Test automation mở app với tham số `--no-update-check` để hộp thoại cập nhật không chen vào giữa test.
- Tiêu đề cửa sổ cố định là `Book AnhTester`. Cửa sổ nhớ vị trí và kích thước.
- Thanh cuộn mảnh kiểu app desktop, chỉ hiện khi rê chuột vào vùng cuộn.
- Cài đặt (tỉ lệ, kích thước cửa sổ) lưu ở `%APPDATA%\Book AnhTester\desktop-settings.json` (macOS: `~/Library/Application Support/Book AnhTester/`). Xoá file này để về mặc định.

## 6. Gợi ý cho Appium

| | Bản release | Bản debug |
|---|---|---|
| `appium:appPackage` | `com.anhtester.book` | `com.anhtester.book.local` |
| `appium:appActivity` | `.MainActivity` | `com.anhtester.book.MainActivity` |
| `appium:automationName` | `UiAutomator2` | `UiAutomator2` |

iOS: `appium:automationName` = `XCUITest`, `appium:bundleId` = `com.anhtester.book`.

**Locator:** app là WebView nhưng `id` của thẻ HTML hiện ra thành `resource-id` trong cây native, `aria-label` thành `content-desc`, nên không cần đổi context sang `WEBVIEW_*`. `resource-id` này **không có tiền tố package**, vì vậy `AppiumBy.id("...")` (tự thêm `com.anhtester.book:id/`) **không tìm thấy**. Dùng:

```java
driver.findElement(AppiumBy.androidUIAutomator(
    "new UiSelector().resourceId(\"bottom-nav-book-management\")"));
```

App có 2 ngôn ngữ (vi/en): `id` không đổi theo ngôn ngữ, còn chữ hiển thị và `content-desc` thì đổi, nên ưu tiên locator theo `resource-id`.

**Windows (app desktop):** cài Appium 4 và driver WinCore (`npm install -g appium@4`, `appium driver install wincore`), không cần WinAppDriver.

| Capability | Giá trị |
|---|---|
| `platformName` | `Windows` |
| `appium:automationName` | `Wincore` |
| `appium:app` | `C:\Users\<tên>\AppData\Local\Programs\Book AnhTester\Book AnhTester.exe` (hoặc `release\win-unpacked\Book AnhTester.exe`) |
| `ms:waitForAppLaunch` | `30` |

`id` của thẻ HTML hiện ra thành **AutomationId** trong cây UI Automation (cùng tên với `resource-id` trên Android), nên tìm bằng `AppiumBy.accessibilityId("sign-in-email")`. Phần tử có `id` mà chỉ chứa chữ (VD dòng lỗi `sign-in-email-helper-text`) bình thường bị Chromium gộp mất id; bản desktop tự gắn `aria-label` = chữ đó (`electron/preload.cjs`) nên vẫn tìm được theo AutomationId, Name là nội dung chữ. Chữ hiển thị / `aria-label` là thuộc tính **Name** (`AppiumBy.name("Login account")`). `data-testid` **không** hiện ra trên Windows. Menu cửa sổ (File, View...) tìm theo Name.

WinCore click bằng chuột thật vào giữa phần tử: phần tử nằm ngoài vùng nhìn thấy thì gọi `windows: scrollIntoView` trước, phím tắt thì đưa cửa sổ app lên trước (`windows: setFocus`), nếu không chuột / phím sẽ rơi vào app khác. Framework mẫu (Java, TestNG, Allure): repo `appium-java-v4`, suite `Suite_BookApp_Windows.xml`.

## 7. Lỗi thường gặp

| Lỗi | Cách xử lý |
|---|---|
| `bun: command not found` sau khi cài | Mở lại terminal / editor để nhận `PATH` mới (`%USERPROFILE%\.bun\bin`) |
| `invalid source release: 21` | `JAVA_HOME` đang trỏ JDK 17, đổi sang JDK 21 |
| `SDK location not found` | Chưa đặt `ANDROID_HOME`, hoặc tạo `android/local.properties` với dòng `sdk.dir=<đường dẫn SDK>` (Windows viết `\\`) |
| `Unable to establish loopback connection` khi chạy Gradle hoặc test Appium Java (Windows) | Đường dẫn TEMP quá dài: tạo thư mục `C:\gtmp` rồi `$env:TEMP='C:\gtmp'; $env:TMP='C:\gtmp'; $env:JAVA_TOOL_OPTIONS='-Djdk.net.unixdomain.tmpdir=C:\gtmp'` |
| `cap sync` báo thiếu web assets | Chưa có `dist/`: chạy `bun run build:android` (không chạy riêng `cap sync`) |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Bản đang cài ký bằng key khác: `adb uninstall com.anhtester.book` (mất dữ liệu app) rồi cài lại |
| `INSTALL_FAILED_VERSION_DOWNGRADE` | APK định cài có `versionCode` nhỏ hơn bản trên máy: gỡ bản cũ, hoặc tăng `versionCode` (mục 3.7) |
| App báo *Webpage not available*, `http://10.0.2.2:3040`, `ERR_ADDRESS_UNREACHABLE` hoặc `ERR_CONNECTION_REFUSED` | APK đang ở chế độ live reload. Đang live reload thì kiểm tra `bun run dev:live` còn chạy; emulator vừa bật chưa có mạng thì đợi vài giây rồi mở lại app. Không dùng live reload nữa thì chạy `bun run build:android` rồi build lại APK (mục 3.6) |
| Git Bash: `adb shell ... /sdcard/...` bị đổi đường dẫn | Đặt `MSYS_NO_PATHCONV=1` trước lệnh, hoặc dùng PowerShell |

## License

[MIT](LICENSE)
