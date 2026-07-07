const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const Jimp = require('jimp');

const update = process.argv.includes('--update');

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function createBaseIcon(filePath, size) {
  const image = new Jimp(size, size, '#2d6a4f');
  await image.writeAsync(filePath);
}

test('ios and android badge snapshots', async () => {
  const { addBadge } = require('../dist/index.js');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-icon-badge-next-'));
  const base = path.join(tmp, 'icon.png');
  const iosOut = path.join(tmp, 'icon.ios.png');
  const androidOut = path.join(tmp, 'icon.android.png');
  const snapshotsPath = path.resolve(__dirname, '__snapshots__/icon-hashes.json');

  await createBaseIcon(base, 1024);

  await addBadge({
    icon: base,
    dstPath: iosOut,
    badges: [
      { type: 'banner', text: 'qa', background: '#235C4B' },
      { type: 'ribbon', text: '0.2.0', background: '#235C4B' },
    ],
  });

  await addBadge({
    icon: base,
    dstPath: androidOut,
    isAdaptiveIcon: true,
    adaptiveSafeMode: true,
    safeZoneScale: 0.72,
    badges: [
      { type: 'banner', text: 'qa', background: '#235C4B' },
      { type: 'ribbon', text: '0.2.0', background: '#235C4B' },
    ],
  });

  const actual = {
    ios: sha256(iosOut),
    android: sha256(androidOut),
  };

  if (update || !fs.existsSync(snapshotsPath)) {
    fs.mkdirSync(path.dirname(snapshotsPath), { recursive: true });
    fs.writeFileSync(snapshotsPath, JSON.stringify(actual, null, 2));
  }

  const expected = JSON.parse(fs.readFileSync(snapshotsPath, 'utf8'));
  assert.deepEqual(actual, expected);
});
