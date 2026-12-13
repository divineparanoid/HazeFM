# TapeFM

TapeFM is a lo-fi radio player built with Tauri, Rust, and TypeScript. It finds live stations through [Radio Browser](https://docs.radio-browser.info/) and includes three offline mixes.

## Development

Install Node.js 22.12 or newer. For the desktop and Android builds, install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) and a stable Rust toolchain.

```sh
npm ci
npm run dev
```

The browser preview runs at http://localhost:1420. Run `npm run tauri dev` to open the desktop app, or `npm run build` to type-check and build the frontend.

### Android

Install Android SDK 36, NDK 28.2.13676358, and JDK 21. Set up `ANDROID_HOME` and `JAVA_HOME` as described in the [Tauri Android setup guide](https://v2.tauri.app/start/prerequisites/#android). Then build an installable debug APK for ARM64:

```sh
rustup target add aarch64-linux-android
npm run tauri -- android build --apk --debug --target aarch64
```

The APK is generated under `src-tauri/gen/android/app/build/outputs/apk/`. Run `npm run tauri -- android dev` for development on a connected device or emulator.

## Playback

The app looks up HTTPS lo-fi streams in Radio Browser. The native app requests the directory through Rust; the browser preview requests it directly. Web Audio drives the visualizer when the stream permits cross-origin analysis. Streams without that permission can still play, but the bars stay still.

The wordmark uses Stretch Pro if installed locally; otherwise it uses the bundled [Unbounded](public/fonts/OFL-Unbounded.txt) font.
