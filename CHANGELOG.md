# Changelog

Notable changes to Rubble Town.

## 2026-12-07

### Added
- **Let Claude play.** Press `` ` `` (or click *Let Claude play* on the title / pause screen) and Claude takes over your current hero: it picks a nearby building (or the nearest enemy), flies there, and wrecks it with laser eyes, charged punches and the hero's own powers, moving on when a building is levelled. A prompt asks first, and the mouse lock is released before it opens so the cursor is free to click **Accept**. While Claude plays, the cursor stays free and a *Claude is playing* badge sits at the bottom of the screen; press `` ` `` or `Esc`, or click **Take control**, to take back control. Code: `src/autopilot.js`, hooked into `src/main.js`.
- **Claude plays with more autonomy.** Instead of hovering at one building, Claude now runs its own behaviour loop and decides what to do next: scouting across town, laser-and-punch sieges, circling strafes, afterburner rams straight through towers, dive bombs from high above, flying down to lift a parked car and hurl it at a building, and fighting enemies. When the town has been quiet for a while it picks a fight itself by calling in a dummy, a swarm, hounds or Vanta, and it breaks off long fights to go back to wrecking. The badge shows what it is doing.

### Fixed
- The big centre banner (for example "IT'S COMING DOWN") no longer runs under the controls panel on smaller screens such as 1280x720. It stays on one line and shrinks to fit the space beside the panel, and refits on resize or when the panel is toggled with H.

### Changed
- `master` now holds the full game (previously only a 2016 README); all earlier work lived on `claude/3d-destructible-town-6chj71`.
