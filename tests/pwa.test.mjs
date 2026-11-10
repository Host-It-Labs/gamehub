import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mobilePlatform } from '../lib/pwa.ts';

void test('detects mobile operating systems, including desktop-identifying iPads', () => {
  assert.equal(mobilePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', 'iPhone', 5), 'ios');
  assert.equal(mobilePlatform('Mozilla/5.0 (Macintosh)', 'MacIntel', 5), 'ios');
  assert.equal(mobilePlatform('Mozilla/5.0 (Linux; Android 14)', 'Linux armv8l', 5), 'android');
  assert.equal(mobilePlatform('Mozilla/5.0 (Macintosh)', 'MacIntel', 0), 'other');
});

void test('manifest supplies standalone installation and real icon assets', async () => {
  const manifest = JSON.parse(await readFile('public/manifest.webmanifest', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.start_url, '/');
  for (const purpose of ['any', 'maskable']) {
    assert.ok(manifest.icons.some(icon => icon.purpose === purpose && icon.sizes === '512x512'));
  }
  for (const icon of manifest.icons) {
    const png = await readFile(`public${icon.src}`);
    assert.equal(png.readUInt32BE(16), Number(icon.sizes.split('x')[0]));
    assert.equal(png.readUInt32BE(20), Number(icon.sizes.split('x')[1]));
  }
});
