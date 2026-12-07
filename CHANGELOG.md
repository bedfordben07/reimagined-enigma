# Changelog

Notable changes to Rubble Town.

## 2026-12-07

### Added
- **Let Claude play.** Press `` ` `` (or click *Let Claude play* on the title / pause screen) and Claude takes over your current hero: it picks a nearby building (or the nearest enemy), flies there, and wrecks it with laser eyes, charged punches and the hero's own powers, moving on when a building is levelled. A prompt asks first, and the mouse lock is released before it opens so the cursor is free to click **Accept**. While Claude plays, the cursor stays free and a *Claude is playing* badge sits at the bottom of the screen; press `` ` `` or `Esc`, or click **Take control**, to take back control. Code: `src/autopilot.js`, hooked into `src/main.js`.

### Fixed
- The big centre banner (for example "IT'S COMING DOWN") no longer runs under the controls panel on smaller screens such as 1280x720. It stays on one line and shrinks to fit the space beside the panel, and refits on resize or when the panel is toggled with H.

### Changed
- `master` now holds the full game (previously only a 2016 README); all earlier work lived on `claude/3d-destructible-town-6chj71`.
