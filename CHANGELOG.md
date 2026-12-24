# Changelog

Notable changes to Rubble Town.

## 2026-12-24 · Helicopters and the other dimensions

### Changed
- **The news helicopter is a real aircraft.** A smooth body in RTN News colours, a glass cockpit with two pilots and a camera operator inside, skids, exhausts, rotor blades with blur, and navigation lights. The camera ball under its nose and its searchlight at night both turn to follow the action.
- **The army gunship is its own design**, no longer the news helicopter in green: a narrow camouflaged body, two stepped cockpits, stub wings with rocket pods and missiles, wheels, and a three-barrelled gun under the chin that tracks you. Its shots now leave from the gun.
- A helicopter that is shot down loses its rotor blur and its lights as it falls.
- **The Sanctum** (Regent's dimension): a swirling green sky round a black star, paved islands with glowing script, broken columns, chains, falls of light, crystals, braziers with real flames, and a carved throne under a floating stone ring. The town far below no longer shows through.
- **The Umbral Reach** (Zenith's dimension): a floor of cracked black glass that mirrors the sky, with light running along the cracks from the throne. A storm-banded ringed planet, a black sun, a ring of mountains, spired towers with pointed windows, and crystal thickets with light inside them. The Sovereign's throne, crown and ground spikes match.
- Portals show the sky of the place they lead to, with arcs of energy licking round the edge.

## 2026-12-24 · Looking around

### Fixed
- **The camera can always be turned.** Where the browser won't hold the mouse, the camera used to stop as soon as the cursor reached the edge of the window. Now resting the cursor against an edge keeps turning, and the first few clicks ask for the mouse again.
- On browsers that don't report mouse movement, such as older iPads, the first movement broke the camera for good.
- With lock-on switched on, a slow look on a trackpad was ignored. It now frees the camera, and so do the arrow keys.
- Moving the cursor over the pause menu no longer turns the camera behind it.

### Added
- Scroll with two fingers to look around. It works everywhere and never runs out of room.
- Drag a finger to look on a touchscreen.
- The start screen and the controls sheet (H) say how to look.

## 2026-12-24 · Let Claude play: a tactical brain

### Changed
- **Claude fights with a plan, not one objective at a time.** Several times a second it weighs every enemy at once (how dangerous, how close, how hurt, whether it can be shot without hitting a building, and how it is moving, so its shots are led) along with its own health, its shield energy and whether it is being swarmed. From that it picks a stance (finish off a weak enemy, kite at range, thin out a pack, break out when crowded, or back off to heal), a target, and the best firing position from dozens it scores for range, a clear line of fire, distance from the other enemies and a path that doesn't fly through walls. The badge shows the plan, for example "picking off the hounds · clear shot".
- **It avoids damage in fights.** None to the town: no rams, dives, thrown cars or area powers while enemies are about, and the laser only fires when the line to the target and the crosshair are both clear of buildings. As little as possible to itself: it keeps its distance, jinks when anything is close or it takes a hit, raises the shield when pressed and sends in drones when outnumbered.
- **After it beats every enemy it patrols** above the rooftops without wrecking anything, picks an upgrade (survival first), and calls in the next fight after 10 to 20 seconds. Knocked-out dummies now count as beaten.
- Heroes can describe their powers to it with `kit.ai = { ranged, shield, repair, keep }` (a town-safe weapon, a guard, a building repair for lulls, and a preferred fighting distance).

## 2026-12-24

### Added
- Claude, a new hero designed by Claude for itself: a slender figure in matte clay with a dark, calm face, a pale sash and twelve rays floating in a sunburst behind its shoulders. The rays fold back along the body at speed, and each can do a different job at the same moment.
- Claude's powers: Rays (1) shares the free rays out among your enemies, robots first, and never harms a building. Corona (2) circles six rays into a shield that soaks up hits and turns bullets and rockets back. Restore (3) rebuilds damaged buildings nearby and clears their rubble. Foresight steps round one blow every five seconds.
- "Accept, in Claude's own body" in the prompt that lets Claude play.
- Lock-on, switched on and off with Y: the camera holds one enemy under the crosshair, laser eyes stay on it, and punches home in and carry you to it from up to 90 m. When it falls, the next enemy is picked up; swipe the mouse to change enemy. Robots come before police and soldiers.
- A police switch: = turns the wanted level on or off while you play, or use the box in the settings. Off clears your stars and sends the police, tanks and gunships home. An army assault you start yourself carries on.
- Rend, a new hero: a short, heavy brawler in brown leather over a midnight suit, with a single ruby visor and three claws that slide out of each gauntlet. Punches are claw slashes from alternate hands. Hold Q for one broad beam from the visor.
- Rend's powers: a visor blast that bores through buildings (1), a claw frenzy that leaps on the nearest enemy and lands seven slashes (2), and a heal surge (3). Wounds and scuffed armour also close by themselves, even in the middle of a fight.
- Rend fights on foot and is an acrobat. Space again in the air flips; sprinting at a wall runs up it and vaults onto the roof; jumping along a wall runs along it, and Space kicks off. C dodges: a roll, a cartwheel, a handspring, or a dash in the air, and nothing hits Rend while it lasts. Landing on the move rolls out of the fall. Punches in the air, and every third on the ground, are spinning slashes.
- Mimic copies Rend with a pounce and four slashes.

### Removed
- Fog: the distance haze, the lit haze in the air, and the fog weather (with its Stalker ambush). The town, hills and sea are clear to the horizon, and rain no longer greys them out. One full-screen pass fewer to draw.
- Volt, along with overdrive, the lightning storm and the bolt dash. Rend takes the same place in the hero list.

### Changed
- A tidier screen: you in the bottom left, powers in the bottom right, score, police and lock-on in the top right, enemies in the top centre, news in the top left. Nothing overlaps any more. The always-open controls list is gone; H opens a sheet with the controls for the hero you're playing and pauses the game.
- Powers are tiles that stay quiet when ready and show a countdown when they aren't. The start and pause screen fits on one page, and the enemy menu is sorted into enemies, bosses, events and options. FPS and other numbers are off unless you tick "Show FPS and stats".
- Nothing needs a right click any more, so the game plays on a trackpad: hold Q for laser eyes with every hero (K still works). Render quality moved from Q to the minus key.
- Flying: the body now lies along the way it is going. It tips forward as speed builds, stretches up on a climb, goes head first into a dive, rolls into turns, and swings its legs out in front to brake. Legs and arms trail a moment behind the body. Hovering drifts on the air instead of holding still.
- Flight handling: thrust builds and fades instead of switching on, turns are smooth arcs that keep your speed, and letting go glides to a stop. Taking off from the ground pushes you up off it. Boosting while holding A or D does a barrel roll.
- Running: strides match the speed, so planted feet no longer slide (at sprint speed they used to skate at about 6 m/s; now under 0.1). Arms swing against the legs, hips and shoulders turn, and the body leans into starts, stops and turns. Turning on the spot takes steps.
- Jumps tuck and reach for the ground, landings sink into the knees, and a hard landing goes down on one knee and a hand.
- Punches, throws and charged hits plant the feet in a real stance.
- Zenith's feet stay on the skiff while the knees take up the ride, and the skiff banks and noses into turns, climbs and dives.
- The follow camera has a little weight: you pull ahead when you speed up, it settles when you stop, and it leans slightly into flying turns.
- Villains use all of the same movement and turn smoothly instead of snapping round. Giants' footsteps shake the ground when a foot lands. Behemoth kneels on one knee instead of sinking into the road, and the Sniper leaps between roofs.
- Hounds trot and gallop with paws that grip, gather and stretch through a leap, and lean into turns. The builder drone tips the way it flies.
- Every hero, villain and robot has been remodelled from scratch. Bodies used to be about 200 separate parts pushed together; each is now one continuous skin over a human skeleton that bends at the joints, with muscle under it and bevelled armour plates cut to follow it.
- Seven new hero designs (Sentinel, Spectre, Rend, Titan, Regent, Zenith, Magnitude), each with its own proportions, helmet, plates and finish. Hands have fingers and thumbs that close into fists.
- New designs for Colossus, Warlord, Behemoth, Axiom Prime, the Umbral Sovereign, Vanta, the Sniper and the Stalker, and for the shades and wraiths. Before, most of them were a recoloured Sentinel. Mimic still copies whichever hero you play.
- The Revenant has a new body that stays in one piece when it is thrown about. Pauldrons, blades and knee guards still get knocked off.
- Hounds are sculpted dogs with haunches, hocks, paws, teeth and a spined back instead of boxes. Swarm bots and the builder drone are new too.
- Cloaks on Regent, Warlord, the Sovereign and shades are cloth that hangs, ripples and streams back with speed.
- About 40% fewer draw calls in the street view (1,322 to 790) for about 1% more triangles. The game sculpts the villains between frames after loading, so they don't cause a pause when they appear.

### Fixed
- One punch no longer blows up a house. All 43 pitched-roof houses, the clock tower's spire, the stadium stands, the cranes and the shop awnings had parts that only touched the rest of the building at block edges, and the collapse check ignored edges. It read those parts as floating, so the first hit anywhere brought them down whole, and the fall often wrecked the rest. Blocks now hold each other up along edges as well as faces. Buildings still come down when a storey is gutted, and a fully charged punch from Titan can still fell a tower.
- The clock tower's flagpole now stands on its spire instead of floating half a metre above it.

## 2026-12-23

### Added
- Townspeople and soldiers have real bodies: tapered limbs, shoulders, necks, hips, hands with fingers, and shoes. Elbows and knees bend as they walk, run, kneel and aim, and feet meet the ground at every step.
- Modelled heads: a jaw, nose, brow, lips and ears, seven hairstyles with volume, beards, glasses, caps and beanies.
- No two builds alike: height, weight, shoulders, hips and posture vary, with open jackets, hoods, collars, skirts, dresses, backpacks and shoulder bags. Some people text, take a call or walk with their hands in their pockets. When they panic, some cover their heads, some fling up their arms and some sprint.
- Soldiers carry a modelled rifle in both hands, kneel to fire with it at the shoulder, and wear shaped helmets, plate carriers, pouches, knee pads and packs.
- Battle damage on heroes and villains: scratches, chipped edges, dents, dust and soot build up as they fight. A hero's armour mends itself after 20 seconds out of trouble, and is good as new after a knock-out or a rebuild (T). An enemy's damage follows its health, so rewinding time undoes it. Dents are drawn in the light only: no one's shape changes.
- Clothes and faces for the townspeople: tees, check shirts, hoodies and open jackets, belts, jeans, shorts and shoes, with woven, creased cloth, and softer skin with hair, beards and features. No two dress quite alike.
- Soldiers wear camouflage, plate carriers with pouches, helmets with straps, knee pads, gloves and boots.
- Beveled blocks: the outer edges of buildings (corners, ledges, window reveals, broken edges) are softly rounded in the light. It is done in the shader, so blocks are still 12-triangle cubes and walls stay flat.
- Noise displacement on breaks: where masonry is knocked out, the blocks round the hole get ragged corners. Rebuilding or rewinding puts them back straight.
- Town-wide sun shadows. The sharp shadow near you now hands over to a second map that covers the whole town, so far streets and towers no longer lose their shadows. It is redrawn only when the town or the sun changes.
- A new water shader for the river, reservoir, flood and sea: moving swell, reflections of the town, a see-through bed in the shallows, foam where water meets walls and ships, and rings where things splash in. Floods run muddy.
- Volumetric sunlight: light and shadow show in the air between buildings, stronger in fog, rain and dust. Off on Low quality.
- Procedural trees (four kinds), leafy town trees and up to 2,600 boulders in the countryside.
- Weathered materials: grime and rain streaks on masonry, uneven glass, and land that changes between grass, worn earth, rock, sand and snow by height and slope.

### Changed
- Hero armour is smooth plates over a dark body, without the ridges that made limbs look like stacked rings. Chests are slimmer, shoulders are layered, and feet are proper boots. Villains built on the same frame (Colossus, Warlord, Mimic, Vanta, Behemoth, Axiom Prime) get it too.
- People are drawn in two calls for the whole crowd, detailed near the camera and lighter beyond 34 m.
- Dust, smoke, fire and spray are soft: they are lit by the sun, sit in shadow, blend into surfaces instead of cutting through them, and are sorted by depth.
- About half the triangles per frame at High quality (33.8 to 19.0 million in the street view), because ambient occlusion reuses the scene's depth instead of drawing the town a second time.
- Rubble is chunky, dented lumps of masonry with worn edges instead of near-cubes. Glass still breaks into shards.

### Fixed
- Grass no longer flickers through the main street.
- Ambient occlusion no longer draws ghost outlines of buildings on the tunnel walls.
- The dark square of grass round the town blends into the countryside when seen from the air.

## 2026-12-07

### Added
- **Let Claude play.** Press `` ` `` (or click *Let Claude play* on the title / pause screen) and Claude takes over your current hero: it picks a nearby building (or the nearest enemy), flies there, and wrecks it with laser eyes, charged punches and the hero's own powers, moving on when a building is levelled. A prompt asks first, and the mouse lock is released before it opens so the cursor is free to click **Accept**. While Claude plays, the cursor stays free and a *Claude is playing* badge sits at the bottom of the screen; press `` ` `` or `Esc`, or click **Take control**, to take back control. Code: `src/autopilot.js`, hooked into `src/main.js`.
- **Claude plays with more autonomy.** Instead of hovering at one building, Claude now runs its own behaviour loop and decides what to do next: scouting across town, laser-and-punch sieges, circling strafes, afterburner rams straight through towers, dive bombs from high above, flying down to lift a parked car and hurl it at a building, and fighting enemies. When the town has been quiet for a while it picks a fight itself by calling in a dummy, a swarm, hounds or Vanta, and it breaks off long fights to go back to wrecking. The badge shows what it is doing.

### Fixed
- The big centre banner (for example "IT'S COMING DOWN") no longer runs under the controls panel on smaller screens such as 1280x720. It stays on one line and shrinks to fit the space beside the panel, and refits on resize or when the panel is toggled with H.

### Changed
- `master` now holds the full game (previously only a 2016 README); all earlier work lived on `claude/3d-destructible-town-6chj71`.
