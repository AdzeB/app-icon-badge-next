const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const Jimp = require('jimp');

const repoRoot = path.resolve(__dirname, '..');
const cliPath = path.join(repoRoot, 'dist', 'cli.js');

async function createIcon(filePath, color = '#336699') {
  const image = new Jimp(1024, 1024, color);
  await image.writeAsync(filePath);
}

async function createCliFixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-icon-badge-next-cli-'));
  const icon = path.join(tmp, 'icon.png');
  await createIcon(icon);
  return { tmp, icon };
}

function runCli(args) {
  return execFileSync(process.execPath, [cliPath, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function previewPaths(icon) {
  return {
    android: icon.replace(/\.(png|jpg|jpeg)$/i, '.android.preview.png'),
    ios: icon.replace(/\.(png|jpg|jpeg)$/i, '.ios.preview.png'),
  };
}

test('add-badge preview without platform writes both android and ios previews', async () => {
  const { icon } = await createCliFixture();
  const previews = previewPaths(icon);

  runCli(['add-badge', icon, '--text', 'QA', '--type', 'banner', '--preview']);

  assert.equal(fs.existsSync(previews.android), true);
  assert.equal(fs.existsSync(previews.ios), true);
});

test('add-badge preview with platform ios writes only the ios preview', async () => {
  const { icon } = await createCliFixture();
  const previews = previewPaths(icon);

  runCli(['add-badge', icon, '--text', 'QA', '--type', 'banner', '--platform', 'ios', '--preview']);

  assert.equal(fs.existsSync(previews.ios), true);
  assert.equal(fs.existsSync(previews.android), false);
});

test('add-badge preview with platform android writes only the android preview', async () => {
  const { icon } = await createCliFixture();
  const previews = previewPaths(icon);

  runCli(['add-badge', icon, '--text', 'QA', '--type', 'banner', '--platform', 'android', '--preview']);

  assert.equal(fs.existsSync(previews.android), true);
  assert.equal(fs.existsSync(previews.ios), false);
});

test('add-badge rejects unsupported badge types with a useful validation error', async () => {
  const { icon } = await createCliFixture();

  assert.throws(
    () => runCli(['add-badge', icon, '--text', 'QA', '--type', 'bogus', '--preview']),
    (error) => {
      assert.equal(error.status, 1);
      assert.match(error.stderr, /Expected 'banner' \| 'ribbon'/);
      return true;
    },
  );
});

test('add-badge dry-run preview exits successfully without writing preview files', async () => {
  const { icon } = await createCliFixture();
  const previews = previewPaths(icon);

  runCli(['add-badge', icon, '--text', 'QA', '--type', 'banner', '--preview', '--dry-run']);

  assert.equal(fs.existsSync(previews.android), false);
  assert.equal(fs.existsSync(previews.ios), false);
});

test('version flag prints the package version', () => {
  const expectedVersion = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')).version;

  const output = runCli(['--version']);

  assert.equal(output.trim(), expectedVersion);
});
