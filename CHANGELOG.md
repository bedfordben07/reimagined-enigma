# Changelog

Notable changes to Rubble Town.

## 2026-12-23

### Added
- Beveled blocks: the outer edges of buildings (corners, ledges, window reveals, broken edges) are softly rounded in the light. It is done in the shader, so blocks are still 12-triangle cubes and walls stay flat.
- Noise displacement on breaks: where masonry is knocked out, the blocks round the hole get ragged corners. Rebuilding or rewinding puts them back straight.

### Changed
- Rubble is chunky, dented lumps of masonry with worn edges instead of near-cubes. Glass still breaks into shards.
