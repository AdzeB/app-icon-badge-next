# app-icon-badge-next

## 0.3.0

### Minor Changes

- 7a49426: Fix the Expo config plugin and CLI, and simplify the internals. Verified end-to-end with real `expo prebuild` runs on iOS and Android.

  **Fixes**

  - The Expo config plugin is now a synchronous `ConfigPlugin`. Previously it returned a `Promise` into Expo's synchronous plugin chain, which broke config resolution in real `expo prebuild`/`expo config` runs. Badged icons are generated at plugin-apply time — before Expo's own icon handling reads the rewritten paths — via a synchronous worker spawn, short-circuited by a deterministic cache.
  - The plugin is now idempotent: Expo re-applies plugins to already-rewritten configs, which previously could badge an already badged icon.
  - The plugin no longer mutates nested `android`/`ios` config objects in place. The evaluated config shares object references with the raw app.json config, so in-place mutation leaked generated `.expo/app-icon-badge/...` paths into the user's app.json whenever Expo CLI persisted a config modification (e.g. a derived `bundleIdentifier`).
  - CLI: `--platform` now actually defaults to `all` and `--color` to `white` (they were accidentally passed as option descriptions, so a bare `add-badge` invocation silently did nothing).
  - CLI: `--version` reads from package.json, validation errors print friendly one-line messages, and failures exit non-zero instead of dumping an unhandled rejection.

  **Behavior changes**

  - `addBadge` (library API): `adaptiveSafeMode` now defaults to `true`, matching the plugin. Pass `adaptiveSafeMode: false` to keep the previous library default.
  - Dry runs rewrite config paths but no longer generate files or write cache entries.

  **Internal**

  - All option defaults now live in the zod schemas (single source of truth), with compile-time assertions tying schema inputs to the public types in `types.ts`.
  - Removed the single-implementation `ImageEngine` abstraction; rendering uses Jimp directly with full typing (no more `any`/`unknown`/`never` casts) and one less full-bitmap copy per badge.
  - The plugin's six copy-pasted icon branches are now a declarative target table; the cache manifest is read once per evaluation.
  - `@expo/config-plugins` is a type-only devDependency again — no runtime Expo dependency.

## 0.2.0

- Initial public release.
- Expo config plugin, library API (`addBadge`), and CLI (`app-icon-badge-next add-badge`).
- Platform-aware badge configuration (`badges`, `ios.badges`, `android.badges`).
- Android adaptive icon safe-zone support (`adaptiveSafeMode`, `android.safeZoneScale`).
- Badge text controls: `fontScale`, `padding`, `letterSpacing`, `opacity`.
- Deterministic cache, debug, and dry-run modes.
- Expo 54+ icon model handling (root icon, Android icon + adaptive foreground, iOS string and object variants).
