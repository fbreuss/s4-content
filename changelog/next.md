**Stable now has everything of the recent Preview version 18**. As in Preview, most gameplay changes and fixes are only active in **UBO-Test and Tournament** lobbies; **(all balancings)** marks the ones for every game. All details: changelog, tab Preview.

# Fixed
- **Many FEs fixed**, e.g. when clicking too fast through menus and lobbies, in games with AIs, with trade, donkeys and soldiers, in the network layer, with the History Edition's graphics (PC locked, standby, monitor change), when zoomed out far, when a lot of land changes its owner at once and the "settlers not working anymore" bug (**Many thanks to pikechu!**).
- **Desyncs fixed**: a player leaves and becomes an AI, too many commands at once, pausing a multiplayer game for more than 20 seconds, good distribution, settings left over from the previous game, settlers and effects that only one PC had on screen, different CPU architectures (Windows on ARM / Mac).
- **No more freezes when zooming out** the first time after starting Settlers 4 (HD-Patch; in multiplayer everybody had to wait).
- Loading a savegame: thieves, pioneers, geologists, gardeners and soldiers continue their job (thieves keep their goods, **no more stuck pioneers on paths**), old saves keep the lobby settings they were started with.
- Workers of **small Viking temples** start working again.
- War ships and war machines stop shooting once their target building is destroyed.
- Builders no longer walk to a construction site just to hammer once or to wait next to it.
- Construction sites keep their priority when paused and resumed; a storage area slot is free again after pausing.
- Lobby (all balancings): game names (no "(Troja) (Troja)" any more, which broke joining), more responsive, the invite list also shows "offline" friends, the script settings button stays in place on small screens, clearer messages why a join fails (e.g. router / NAT).
- Fog of war artifacts, sound spam in some menus, scrolling at the screen edge, the pause cursor after moving the screen, minimap pings independent of the FPS, white artifacts on the minimap, lags from the sound manager, long waiting at the map exit.
- SULib commands and Lua overflows.

# Added
- **ExtraZoom** (all balancings): min / max zoom and zoom speed (HD-Patch settings, "Other", "Zoom"). Zoomed out you see much more, so it needs much more computing power and memory: fewer FPS. With the HD-Patch the far zoom ends before the HD-Patch would crash; without it **too far can crash** depending on your system.
- **Building selection by footprint** (all balancings, optional, default on): a click anywhere on a building selects it, not only on its hotspot.
- **Construction sites**:
	- get boards, stone and gold before everybody else (also before barracks), sites with priority get all 3 goods first, and they request every tick instead of every 15th
	- are never paused and prioritized at once: pausing removes the priority, priority resumes the site
	- storages, smiths, barracks, vehicle halls, shipyards, ports and marketplaces can be set up during construction
- **Leveling bug fixed**: buildings always leave a flat area where they can be rebuilt without levelers.
- **Marketplaces and harbors**: priority over production buildings (except infinite orders), the piles depend on the number of goods (one good = all 8 piles), no more stuck trade piles, goods without an order are put down next to it, "request donkeys back", a waiting time for donkeys / ships (with a bar) or send them at once.
- **Vehicles**: war machines, carts and donkeys get through crowds much faster, settlers walk around vehicles, carts load faster.
- **Range displays** of priests, spell areas, tower land, towers, ranged units, war machines and war ships: S4 markers or areas, colours per display, settings window (HD-Patch settings "Other" or hotkey), hold / toggle keys (Shift by default).
- **Buildings**: all finished buildings heal 1 HP every 45 ticks, all damaged ones smoke and show an HP bar in their menu.
- **Thieves**: keep stolen goods or drop them at once (new GUI), keep them at a distance < 4, and can steal from piles while the worker is working.
- **Toolsmith order list** (off by default = original behaviour, switch on with the preset in the HD-Patch settings, "UI Patches"): tools in the order you ordered them, fixed amounts in addition to infinite, change or remove entries in the list.
- **Pause**: move the view with the right mouse button, zoom with the wheel, click on the minimap. In multiplayer the host pauses with the pause key if the game speed is changeable in the lobby.
- **Fog of war updates much quicker** (12 instead of 40 ticks), **pings** are visible in the fog and drawn on top of everything.
- Priests get waypoints like soldiers; the Viking spells "Freeze enemies" and "Fear" also hit enemy priests.
- The settler overview shows donkeys, the settler search finds donkeys, carts, war machines and ships, X opens the raw material priorities directly.
- Chat messages when a hunter finds no animals (once per building) and when Settlers 4 runs out of memory (save and restart in time).
- New **hotkeys** for pause / priority (next building with the same state, pause / resume all) and the range displays: see the Hotkeys GUI.
- "!skip 5m" fast-forwards 5 minutes, "!skip stop" cancels; Ctrl+C / Ctrl+V copies / pastes the random map key.
- Modding: priestCount, smokePositions and several piles of the same good (BuildingInfo.xml), minRange, range and searchRange per unit.

# Changed
- **PT script** (all balancings): entities at the axis are **blocked instead of killed** (geologists, pioneers, soldiers, vehicles stop and don't attack over it), fixes for towering and for work close to the wall.
- **Performance**: path search of blocked units up to 14 times faster (same behaviour), quicker saves, instant building points (at once, they stay when placing repeatedly), lobby and background tasks.
- Statistics are saved in the savegame, a few values fixed.
- Better Chat Symbols: Trojan ballista added.
