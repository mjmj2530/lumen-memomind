import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rgbaToGray4, paginateText, buildSampleToothDiagram } from '../plugin/gray4.js';

test('rgbaToGray4 packs even pixel into high nibble and odd pixel into low nibble', () => {
  const rgba = new Uint8Array([
    255, 255, 255, 255, // x=0 -> 0xF
    0, 0, 0, 255,       // x=1 -> 0x0
    0, 0, 0, 255,       // x=0,y=1 -> 0x0
    255, 255, 255, 255, // x=1,y=1 -> 0xF
  ]);
  const res = rgbaToGray4(rgba, 2, 2, { invertLightBg: false });
  assert.equal(res.stride, 1);
  assert.deepEqual([...res.bytes], [0xf0, 0x0f]);
});

test('rgbaToGray4 inverts predominantly white-background diagrams to prevent waveguide glare', () => {
  const rgba = new Uint8Array(4 * 4 * 4).fill(255); // all white
  // 1 black line pixel at (0,0)
  rgba[0] = 0; rgba[1] = 0; rgba[2] = 0;
  const res = rgbaToGray4(rgba, 4, 4, { invertLightBg: true });
  assert.equal(res.inverted, true);
  assert.equal((res.bytes[0] >> 4) & 0x0f, 15); // line stays bright
  assert.equal(res.bytes[0] & 0x0f, 0);         // background becomes black
});

test('paginateText wraps Korean study text cleanly into bounded HUD pages', () => {
  const pages = paginateText('가역성 치수염은 냉자극에 짧고 예리한 통증을 보이며 자극 제거 시 즉시 소실된다.', {
    maxCharsPerLine: 12,
    maxLinesPerPage: 2,
  });
  assert.ok(pages.length >= 2);
  for (const p of pages) {
    assert.ok(p.split('\n').length <= 2);
  }
});

test('buildSampleToothDiagram generates valid 288x288 GRAY_4 buffer', () => {
  const img = buildSampleToothDiagram(288, 288);
  assert.equal(img.stride, 144);
  assert.equal(img.bytes.length, 144 * 288);
});

test('manifest.json conforms to Bridge 2.0 schema', () => {
  const manifest = JSON.parse(readFileSync(new URL('../plugin/manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.bridgeVersion, '2.0');
  assert.equal(manifest.schemaVersion, 2);
  assert.ok(manifest.permissions.some((p) => p.name === 'display'));
  assert.ok(manifest.permissions.some((p) => p.name === 'audio.capture'));
});
