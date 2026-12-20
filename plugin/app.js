import { createGMPlugin } from './vendor/gm-plugin-web-sdk.esm.js';
import {
  HUD_WIDTH,
  HUD_HEIGHT,
  SPLIT_LEFT_WIDTH,
  SPLIT_RIGHT_X,
  SPLIT_RIGHT_WIDTH,
  paginateText,
  buildSampleToothDiagram,
} from './gray4.js';

const SAMPLE_TITLE = '■ 가역성 vs 비가역성 치수염';
const SAMPLE_BODY = [
  '■ 가역성 치수염 (Reversible)',
  '· 통증: 냉자극에 짧고 예리, 자극 제거 시 즉시 소실',
  '· 자발통/야간통: 없음',
  '· 처치: 우식 제거 후 간접 치수복조',
  '',
  '■ 비가역성 치수염 (Irreversible)',
  '· 통증: 자극 제거 후에도 지속되는 잔통',
  '· 자발통·야간통·온열통 흔함',
  '· 처치: 근관치료(RCT) 또는 발수 필요',
].join('\n');

const gm = createGMPlugin();

const state = {
  ready: false,
  pageCreated: false,
  clinicalPrivacy: false,
  endpoint: '',
  token: '',
  title: SAMPLE_TITLE,
  pages: paginateText(SAMPLE_BODY, { maxCharsPerLine: 20, maxLinesPerPage: 10 }),
  pageIndex: 0,
  diagram: buildSampleToothDiagram(288, 288),
  capture: null,
  opusChunks: [],
  opusBytes: 0,
  opusFrames: 0,
};

const el = {
  status: document.getElementById('bridgeStatus'),
  canvas: document.getElementById('hudCanvas'),
  pageIndicator: document.getElementById('pageIndicator'),
  btnPrev: document.getElementById('btnPrev'),
  btnNext: document.getElementById('btnNext'),
  btnSample: document.getElementById('btnSample'),
  btnPushHud: document.getElementById('btnPushHud'),
  chkClinicalPrivacy: document.getElementById('chkClinicalPrivacy'),
  btnMicStart: document.getElementById('btnMicStart'),
  btnMicStop: document.getElementById('btnMicStop'),
  micStats: document.getElementById('micStats'),
  txtQuery: document.getElementById('txtQuery'),
  btnAsk: document.getElementById('btnAsk'),
  txtEndpoint: document.getElementById('txtEndpoint'),
  txtToken: document.getElementById('txtToken'),
  btnSaveConfig: document.getElementById('btnSaveConfig'),
  logLine: document.getElementById('logLine'),
};

function log(msg) {
  el.logLine.textContent = msg;
}

function bytesToBase64(bytes) {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function renderLocalPreview() {
  const ctx = el.canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, HUD_WIDTH, HUD_HEIGHT);

  const totalPages = state.pages.length + 1; // Last page = full-screen diagram zoom
  const isFullDiagram = state.pageIndex === state.pages.length;
  el.pageIndicator.textContent = `Page ${state.pageIndex + 1}/${totalPages}`;

  // Draw GRAY_4 bitmap into green waveguide preview
  const drawGray4 = (img, dx, dy, scale = 1) => {
    const tmp = ctx.createImageData(img.width, img.height);
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const b = img.bytes[y * img.stride + (x >> 1)];
        const level = (x & 1) === 0 ? (b >> 4) & 0x0f : b & 0x0f;
        const g = Math.round((level / 15) * 255);
        const o = (y * img.width + x) * 4;
        tmp.data[o] = 0;
        tmp.data[o + 1] = g;
        tmp.data[o + 2] = Math.round(g * 0.25);
        tmp.data[o + 3] = 255;
      }
    }
    const off = document.createElement('canvas');
    off.width = img.width;
    off.height = img.height;
    off.getContext('2d').putImageData(tmp, 0, 0);
    ctx.drawImage(off, dx, dy, img.width * scale, img.height * scale);
  };

  if (isFullDiagram) {
    drawGray4(state.diagram, 156, 31, 1);
    ctx.fillStyle = '#38e57d';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Full Diagram View (600×350 GRAY_4)', 12, 24);
  } else {
    drawGray4(state.diagram, 0, 31, 1);
    ctx.strokeStyle = '#1f6e3f';
    ctx.beginPath();
    ctx.moveTo(SPLIT_LEFT_WIDTH + 6, 10);
    ctx.lineTo(SPLIT_LEFT_WIDTH + 6, HUD_HEIGHT - 10);
    ctx.stroke();

    const lines = state.pages[state.pageIndex].split('\n');
    let y = 34;
    for (const line of lines) {
      const isHeading = line.startsWith('■');
      ctx.fillStyle = isHeading ? '#52ff98' : '#2fd471';
      ctx.font = `${isHeading ? '700' : '400'} 16px "Apple SD Gothic Neo", sans-serif`;
      ctx.fillText(line, SPLIT_RIGHT_X, y, SPLIT_RIGHT_WIDTH);
      y += isHeading ? 26 : 22;
    }
  }

  ctx.fillStyle = '#1f8a4c';
  ctx.font = '12px monospace';
  const modeTag = state.clinicalPrivacy ? 'CLINICAL PRIVACY: MIC BLOCKED' : 'LUMEN HUD · READY';
  ctx.fillText(`${modeTag}   [${state.pageIndex + 1}/${totalPages}]`, 12, HUD_HEIGHT - 10);
}

async function pushToGlasses() {
  renderLocalPreview();
  if (!state.ready) {
    log('Preview updated (Bridge offline — open in MemoMind Studio or App).');
    return;
  }
  const totalPages = state.pages.length + 1;
  const pageText =
    state.pageIndex < state.pages.length
      ? `${state.pages[state.pageIndex]}\n[${state.pageIndex + 1}/${totalPages}]`
      : `Full Diagram [${totalPages}/${totalPages}]`;

  try {
    if (!state.pageCreated) {
      await gm.display.createPage();
      state.pageCreated = true;
    }

    const imgBase64 = bytesToBase64(state.diagram.bytes);
    const isFullDiagram = state.pageIndex === state.pages.length;

    if (isFullDiagram) {
      await gm.display.rebuildPage([
        {
          type: 'text',
          id: 1,
          x: 12,
          y: 4,
          width: 576,
          height: 24,
          border: 0,
          radius: 0,
          text: `Full Diagram View [${totalPages}/${totalPages}]`,
        },
        {
          type: 'image',
          x: 156,
          y: 31,
          width: state.diagram.width,
          height: state.diagram.height,
          stride: state.diagram.stride,
          dataBase64: imgBase64,
        },
      ]);
    } else {
      await gm.display.rebuildPage([
        {
          type: 'image',
          x: 0,
          y: 31,
          width: state.diagram.width,
          height: state.diagram.height,
          stride: state.diagram.stride,
          dataBase64: imgBase64,
        },
        {
          type: 'text',
          id: 1,
          x: SPLIT_RIGHT_X,
          y: 16,
          width: SPLIT_RIGHT_WIDTH,
          height: 318,
          border: 0,
          radius: 0,
          text: pageText,
        },
      ]);
    }
    log(`Pushed page ${state.pageIndex + 1}/${totalPages} to glasses.`);
  } catch (err) {
    log(`HUD push failed: ${err.message || err}`);
  }
}

function stepPage(delta) {
  const total = state.pages.length + 1;
  state.pageIndex = (state.pageIndex + delta + total) % total;
  pushToGlasses();
}

async function startCapture() {
  if (state.clinicalPrivacy) {
    log('Blocked: Clinical Privacy Mode is ON.');
    return;
  }
  if (!state.ready) {
    log('Bridge not ready — run inside MemoMind Studio or App for Opus capture.');
    return;
  }
  try {
    state.opusChunks = [];
    state.opusBytes = 0;
    state.opusFrames = 0;
    const capture = await gm.audio.openCapture({
      profile: 'interactive',
      pickupMode: 'frontFocus',
      noiseReduction: true,
    });
    state.capture = capture;
    el.btnMicStart.disabled = true;
    el.btnMicStop.disabled = false;
    log('Streaming 16 kHz Opus audio from glasses…');

    (async () => {
      for await (const chunk of capture.stream) {
        state.opusChunks.push(chunk.data);
        state.opusBytes += chunk.data.byteLength;
        state.opusFrames += chunk.frameCount;
        el.micStats.textContent = `Live · ${state.opusFrames} frames · ${(state.opusBytes / 1024).toFixed(1)} KiB`;
      }
    })().catch((e) => log(`Capture stream error: ${e.message || e}`));
  } catch (err) {
    log(`openCapture failed: ${err.message || err}`);
  }
}

async function stopCapture() {
  if (!state.capture) return;
  try {
    const summary = await state.capture.stop();
    state.capture = null;
    el.btnMicStart.disabled = false;
    el.btnMicStop.disabled = true;
    el.micStats.textContent = `Stopped · ${summary.durationMs} ms · ${summary.opusBytes} B`;
    log(`Captured ${summary.durationMs} ms Opus (${summary.deliveredFrameCount} frames).`);
  } catch (err) {
    log(`stopCapture failed: ${err.message || err}`);
  }
}

async function askBackend() {
  const q = el.txtQuery.value.trim();
  if (!q) return;
  if (!state.endpoint) {
    state.pages = paginateText(`■ 질문: ${q}\n\n· 자체 서버 URL을 설정하면 EC2 루멘 에이전트가 답변과 도식을 반환합니다.`, {
      maxCharsPerLine: 20,
      maxLinesPerPage: 10,
    });
    state.pageIndex = 0;
    await pushToGlasses();
    return;
  }
  try {
    log('Querying self-hosted Lumen backend…');
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(state.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'lumen',
        messages: [{ role: 'user', content: q }],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const answer = data?.choices?.[0]?.message?.content || JSON.stringify(data);
    state.pages = paginateText(answer, { maxCharsPerLine: 20, maxLinesPerPage: 10 });
    state.pageIndex = 0;
    await pushToGlasses();
  } catch (err) {
    log(`Backend error: ${err.message || err}`);
  }
}

async function saveConfig() {
  state.endpoint = el.txtEndpoint.value.trim();
  state.token = el.txtToken.value.trim();
  if (state.ready) {
    await gm.storage.set('lumen-config', {
      endpoint: state.endpoint,
      clinicalPrivacy: state.clinicalPrivacy,
    });
  }
  log('Config saved.');
}

async function init() {
  renderLocalPreview();

  el.btnPrev.addEventListener('click', () => stepPage(-1));
  el.btnNext.addEventListener('click', () => stepPage(1));
  el.btnSample.addEventListener('click', () => {
    state.pages = paginateText(SAMPLE_BODY, { maxCharsPerLine: 20, maxLinesPerPage: 10 });
    state.pageIndex = 0;
    pushToGlasses();
  });
  el.btnPushHud.addEventListener('click', pushToGlasses);
  el.chkClinicalPrivacy.addEventListener('change', async () => {
    state.clinicalPrivacy = el.chkClinicalPrivacy.checked;
    if (state.clinicalPrivacy && state.capture) await stopCapture();
    renderLocalPreview();
  });
  el.btnMicStart.addEventListener('click', startCapture);
  el.btnMicStop.addEventListener('click', stopCapture);
  el.btnAsk.addEventListener('click', askBackend);
  el.btnSaveConfig.addEventListener('click', saveConfig);

  try {
    await gm.ready();
    state.ready = true;
    el.status.textContent = 'Bridge 2.0 Ready';
    const saved = await gm.storage.get('lumen-config');
    if (saved?.value) {
      state.endpoint = saved.value.endpoint || '';
      state.clinicalPrivacy = Boolean(saved.value.clinicalPrivacy);
      el.txtEndpoint.value = state.endpoint;
      el.chkClinicalPrivacy.checked = state.clinicalPrivacy;
    }
    await gm.device.subscribeEvents(['button', 'imuGesture', 'connection']);
    gm.device.onButton((evt) => {
      if (evt.action === 'single') stepPage(1);
      else if (evt.action === 'double') stepPage(-1);
    });
    gm.device.onGesture((evt) => {
      if (!evt.active) return;
      if (evt.gesture === 'right') stepPage(1);
      else if (evt.gesture === 'left') stepPage(-1);
    });
    gm.device.onConnection((evt) => {
      el.status.textContent = evt.connected ? 'Bridge 2.0 · Glasses Connected' : 'Bridge 2.0 · Disconnected';
    });
    gm.on('runtime.lifecycleChanged', async (evt) => {
      if ((evt.state === 'stopped' || evt.state === 'failed') && state.capture) {
        await stopCapture();
      }
    });
    await pushToGlasses();
  } catch {
    el.status.textContent = 'Standalone Preview';
    log('Running outside MemoMind Studio/App (preview mode).');
  }
}

init();
