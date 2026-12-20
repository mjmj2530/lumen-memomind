# Lumen Clinical HUD — MemoMind One Plugin

A privacy-first, self-hosted AI assistant and clinical study HUD for **MemoMind One** built on the official **MemoMind Plugin Open Platform (Bridge 2.0 / PhoneSDK + GlassSDK)**.

> **한국어 요약:** 치의학 전공생·의료·연구자를 위한 **600×350 GRAY_4 좌측 고정 도식 + 우측 고밀도 한글 설명 분할 HUD** 및 **자체 호스팅 AI·Opus 음성 수집 플러그인** 프로토타입입니다. 병원 실습·진료실 보호를 위한 **Clinical Privacy Mode(마이크 차단)**를 기본 내장합니다.

---

## Why This Project? (Problem It Solves)

1. **High-density Korean + Visual Diagrams on Monochrome HUD:** Standard text-only HUD screens cannot effectively explain clinical anatomy, differential diagnosis tables, or multi-step procedures. Lumen pairs a **left-pinned GRAY_4 diagram (288×288)** with **paginated structured Korean notes** on the right, plus a full-screen zoom page.
2. **Self-Hosted Privacy for Clinical & Academic Use:** Dental/medical students and researchers cannot send patient-adjacent or lecture audio to third-party cloud memories. Lumen routes `gm.audio.openCapture()` 16 kHz Opus streams directly to the user's own self-hosted backend and includes a one-tap **Clinical Privacy Mode** that immediately blocks microphone capture.
3. **Hands-Free Pagination:** Supports glasses temple button clicks (`single` / `double`), IMU head gestures (`left` / `right`), and standard BLE HID ring/remote navigation.

---

## Architecture

```mermaid
flowchart TB
    G["MemoMind One Glasses\n(600x350 GRAY_4 · 3-Mic Opus · Harman Speaker)"]
    P["Lumen PhoneSDK Plugin (.mmpkg)\nGRAY_4 Tone Converter + Pagination + Privacy Guard"]
    B["Self-Hosted Lumen Backend\n(STT + Medical Glossary + Diagram/Table Generator)"]

    G -->|"Opus 16kHz + Button / IMU"| P
    P -->|"Display Scene + GRAY_4 Bitmaps"| G
    P <-->|"HTTPS / Bearer Token"| B
```

---

## First Prototype Scope (v0.1.0 — Implemented & Tested)

- **Bridge 2.0 Web Plugin (`plugin/`):**
  - `manifest.json`: Bridge 2.0 schema declaring `display`, `audio.capture`, `device.events`, `device.info`, `storage`, and `network`, paired with `com.gm.example.web-bridge` (`gm.scene`, `gm.scene-lz4`, `gm.device-events`).
  - `gray4.js`: Zero-dependency RGBA → **GRAY_4 (16-level, 2 px/byte, high-nibble even x)** converter with automatic white-background inversion (prevents waveguide glare) and Korean line-wrapping paginator.
  - `app.js`: Full `createGMPlugin()` lifecycle, live 600×350 green waveguide preview canvas, `gm.audio.openCapture({ profile: 'interactive', pickupMode: 'frontFocus', noiseReduction: true })`, Clinical Privacy Mode guard, and glasses button/head-gesture pagination.
- **Verified Build & Unit Tests (`test/lumen.test.mjs`):**
  - Automated Node.js tests for GRAY_4 nibble packing, glare inversion, Korean pagination, and Bridge 2.0 manifest validation.
  - Packagable directly into `.mmpkg` via `PhoneSDK/tools/build-mmpkg.mjs`.

## Roadmap (After Receiving Physical Glasses)

1. **Phase 1 (Current — Bridge 2.0 Packaged & Unit-Tested):** PhoneSDK `.mmpkg` (`dist/lumen-memomind-0.1.0.mmpkg`, 5/5 unit tests passing) paired with `web_bridge.gmp`, 600×350 split layout, and self-hosted OpenAI-compatible backend.
2. **Phase 2 (Custom `.gmp` C Plugin):** Native RISC-V C plugin using `host->graphics.framebuffer.lock/unlock` with an embedded 16–17px Korean bitmap font in the 500 KiB Flash budget for ultra-crisp 30 Hz native rendering without firmware modification.
3. **Phase 3 (Desktop / Companion Bridge):** Classic SPP (`00007033` / `00002024`) macOS lecture-room companion daemon for zero-cloud local lecture transcription and review notes.

---

## Quick Start & Verification

```bash
# Run unit tests
node --test test/lumen.test.mjs

# Preview in MemoMind PhoneSDK Browser Studio
node /path/to/plugin-open-platform/PhoneSDK/tools/run-browser-studio.mjs --plugin ./plugin

# Package into .mmpkg
node /path/to/plugin-open-platform/PhoneSDK/tools/build-mmpkg.mjs ./plugin ./dist/lumen-memomind-0.1.0.mmpkg
```

## License

MIT
