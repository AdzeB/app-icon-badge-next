const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { withPlugins } = require('@expo/config-plugins');
const Jimp = require('jimp');

const plugin = require('../app.plugin.js');

const BADGE_DIR = '.expo/app-icon-badge';
const DESTINATIONS = {
  icon: `${BADGE_DIR}/icon.png`,
  iosLight: `${BADGE_DIR}/ios-icon-light.png`,
  androidAdaptiveForeground: `${BADGE_DIR}/android-adaptive-foreground.png`,
  cache: `${BADGE_DIR}/cache.json`,
};

const OPTIONS = { badges: [{ type: 'banner', text: 'QA' }] };

async function createIcon(filePath, color = '#336699') {
  const image = new Jimp(1024, 1024, color);
  await image.writeAsync(filePath);
}

async function createProjectFixture(t) {
  const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'app-icon-badge-next-plugin-'));
  t.after(() => fs.rmSync(projectRoot, { recursive: true, force: true }));
  await createIcon(path.join(projectRoot, 'icon.png'));
  await createIcon(path.join(projectRoot, 'adaptive.png'), '#663399');
  return projectRoot;
}

function createConfig(projectRoot, overrides = {}) {
  return {
    name: 'Badge Fixture',
    slug: 'badge-fixture',
    icon: './icon.png',
    ios: { icon: { light: './icon.png' } },
    android: {
      adaptiveIcon: {
        foregroundImage: './adaptive.png',
        backgroundColor: '#fff',
      },
    },
    _internal: { projectRoot },
    ...overrides,
  };
}

function applyPlugin(config, options = {}) {
  return withPlugins(config, [[plugin, { ...OPTIONS, ...options }]]);
}

function badgeDir(projectRoot) {
  return path.join(projectRoot, BADGE_DIR);
}

function outputPath(projectRoot, destination) {
  return path.join(projectRoot, destination);
}

function hashFile(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function mtimeMs(filePath) {
  return fs.statSync(filePath).mtime.getTime();
}

function generatedEntries(projectRoot) {
  const dir = badgeDir(projectRoot);
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function assertGenerated(projectRoot, destinations) {
  for (const destination of destinations) {
    assert.equal(
      fs.existsSync(outputPath(projectRoot, destination)),
      true,
      `${destination} should exist immediately after plugin application`,
    );
  }
}

function dangerousModPlatforms(config) {
  return Object.entries(config.mods ?? {})
    .filter(([, platformMods]) => {
      return platformMods && typeof platformMods === 'object' && typeof platformMods.dangerous === 'function';
    })
    .map(([platform]) => platform);
}

test('returns synchronously as a plain config object', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot));

  assert.equal(typeof result, 'object');
  assert.notEqual(result, null);
  assert.equal(typeof result.then, 'undefined');
});

test('eagerly generates badged icon files and cache without registering dangerous mods', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot));

  assertGenerated(projectRoot, [
    DESTINATIONS.icon,
    DESTINATIONS.iosLight,
    DESTINATIONS.androidAdaptiveForeground,
    DESTINATIONS.cache,
  ]);
  assert.deepEqual(dangerousModPlatforms(result), []);
});

test('rewrites icon paths on the returned config', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot));

  assert.equal(result.icon, DESTINATIONS.icon);
  assert.equal(result.ios.icon.light, DESTINATIONS.iosLight);
  assert.equal(result.android.adaptiveIcon.foregroundImage, DESTINATIONS.androidAdaptiveForeground);
});

test('replaces nested icon objects without mutating the original app config references', async (t) => {
  const projectRoot = await createProjectFixture(t);
  const cfg = createConfig(projectRoot);
  const origAndroid = cfg.android;
  const origAdaptive = cfg.android.adaptiveIcon;
  const origIos = cfg.ios;
  const origIosIcon = cfg.ios.icon;

  const result = applyPlugin(cfg);

  assert.equal(origAdaptive.foregroundImage, './adaptive.png');
  assert.equal(origIosIcon.light, './icon.png');
  assert.equal(origAndroid.adaptiveIcon, origAdaptive);
  assert.equal(origIos.icon, origIosIcon);
  assert.equal(result.android.adaptiveIcon.backgroundColor, '#fff');
});

test('reapplying the plugin to already-rewritten paths does not badge outputs again', async (t) => {
  const projectRoot = await createProjectFixture(t);
  const first = applyPlugin(createConfig(projectRoot));
  const iconOutput = outputPath(projectRoot, DESTINATIONS.icon);
  const firstHash = hashFile(iconOutput);

  const second = applyPlugin(first);

  assert.equal(hashFile(iconOutput), firstHash);
  assert.equal(second.icon, DESTINATIONS.icon);
  assert.equal(second.ios.icon.light, DESTINATIONS.iosLight);
  assert.equal(second.android.adaptiveIcon.foregroundImage, DESTINATIONS.androidAdaptiveForeground);
});

test('reapplying the plugin to a fresh original config reuses cached outputs without touching files', async (t) => {
  const projectRoot = await createProjectFixture(t);
  applyPlugin(createConfig(projectRoot));
  const outputs = [
    DESTINATIONS.icon,
    DESTINATIONS.iosLight,
    DESTINATIONS.androidAdaptiveForeground,
  ].map((destination) => outputPath(projectRoot, destination));
  const hashesBefore = new Map(outputs.map((filePath) => [filePath, hashFile(filePath)]));
  const pinnedTime = new Date('2001-02-03T04:05:06.000Z');
  for (const filePath of outputs) {
    fs.utimesSync(filePath, pinnedTime, pinnedTime);
  }
  const mtimesBefore = new Map(outputs.map((filePath) => [filePath, mtimeMs(filePath)]));

  applyPlugin(createConfig(projectRoot));

  for (const filePath of outputs) {
    assert.equal(hashFile(filePath), hashesBefore.get(filePath));
    assert.equal(mtimeMs(filePath), mtimesBefore.get(filePath));
  }
});

test('enabled false leaves config paths untouched and does not generate files', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot), { enabled: false });

  assert.equal(result.icon, './icon.png');
  assert.equal(result.ios.icon.light, './icon.png');
  assert.equal(result.android.adaptiveIcon.foregroundImage, './adaptive.png');
  assert.deepEqual(generatedEntries(projectRoot), []);
});

test('missing source files leave that slot untouched while valid slots are rewritten and generated', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot, { icon: './nope.png' }));

  assert.equal(result.icon, './nope.png');
  assert.equal(result.ios.icon.light, DESTINATIONS.iosLight);
  assert.equal(result.android.adaptiveIcon.foregroundImage, DESTINATIONS.androidAdaptiveForeground);
  assert.equal(fs.existsSync(outputPath(projectRoot, DESTINATIONS.icon)), false);
  assertGenerated(projectRoot, [DESTINATIONS.iosLight, DESTINATIONS.androidAdaptiveForeground]);
});

test('dry run rewrites paths on a fresh config without generating files', async (t) => {
  const projectRoot = await createProjectFixture(t);

  const result = applyPlugin(createConfig(projectRoot), { dryRun: true });

  assert.equal(result.icon, DESTINATIONS.icon);
  assert.equal(result.ios.icon.light, DESTINATIONS.iosLight);
  assert.equal(result.android.adaptiveIcon.foregroundImage, DESTINATIONS.androidAdaptiveForeground);
  assert.deepEqual(generatedEntries(projectRoot), []);
});
