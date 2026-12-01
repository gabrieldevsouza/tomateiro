# Tauri + React + Typescript

This template should help get you started developing with Tauri, React and Typescript in Vite.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)

## macOS High Sierra on Intel

The production frontend targets the system WebKit supplied with an updated macOS 10.13.6 installation (Safari 13). Older WebViews use a compact timer layout, a scrollable settings editor and the prefixed Web Audio API when needed.

Build the Intel application on a recent Mac with the Tauri prerequisites, Xcode command line tools, Rust and Bun installed. High Sierra is the target for the resulting application.

```sh
rustup target add x86_64-apple-darwin
bun install --frozen-lockfile
MACOSX_DEPLOYMENT_TARGET=10.13 bun run tauri build --target x86_64-apple-darwin --bundles app
```

The `.app` is under `src-tauri/target/x86_64-apple-darwin/release/bundle/macos/` by default. To verify on High Sierra, open the bundle, set two sessions with four-second durations, and press Play between phases. Listen for four matching tones and check that the timer waits at zero. Start another focus and skip it before zero to check silence.
