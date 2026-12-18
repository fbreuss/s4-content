**This Release-mode is meant for feature-testing and -development only, do not expect stable games yet, features might even break in multiplayer!**
The features listed here are still under development and are subject to change.
Some are still very much in the early stages of development, just to determine whether such a feature is even wanted in the first place, and if so, how it would be received in real-world use cases or how it could be made easier to use.
Please provide **feedback on Discord**.


# Fixed
- Fixes **freezes when zooming out**.
- Games no longer split after a second player drops out.
- **Leaving via the menu** works now instantly without "waiting for player" anymore, and you can also **leave the game while the game waits for another player** (they used to wait up to 20 s each time).
- Fixes **Desyncs** connected to animations and effects on screen, e.g. teardown of a harbor.
- Fixes skipped AutoSaves at 1 minute interval.
- A leaving host properly gives all host-rights to the new one.
- Same random races per team never gives the dark tribe anymore (a map with a fixed dark tribe player gave the other teams a dark tribe too).
- Repeat placement (Ctrl): buildingpoints disappear in the moment the building is placed, not on the network event, making it easier to use.
- Carriers won't drop the pre-requested goods of buildings anymore once the worker enters the building.


# Added
- **Bug report**: **Ctrl+F1 everywhere** (menus, lobby, game) or the **bug button** at the top left in a game to report a bug that is not automatically uploaded (FEs and Desyncs are).

- **Settings-Menu**: adds one *central* settings menu with all previous popups so far with the same look, filter and search for settings. Works *without* HD-Patch so everyone can use it. Open it with **F8** (menus, lobby and game, with the new hotkeys), in the HD-Patch settings ("Settings Menus" > "All Settings (**F8**)") or in a game in S4's options (Options > Game Settings, check box "Settlers United").

- **New look for all SU windows** in the style of S4 (Classic or Stone, following the GUI style of the HD-Patch).

- **Status icons on buildings**:
	- Adds overlays for priority, paused, missing tool / carrier / soldier / raw material / settlers and priests remaining in a building.
	- Tap Alt = on / off, hold Alt = all own buildings, Shift+F6 = settings (see Hotkeys below).

- Pings are now shown in the player-color.

- **Drawing**: you can now draw directly on the map for your **allies** to see: hold the **middle mouse button** (a short click stays the ping). Lines are sent once you let go and drawn in the player-color. Ctrl + middle click removes all drawings, Ctrl+Shift + middle click blocks the drawings of your allies for this game. Change the keys in the new Hotkey-GUI ('drawOnMap') and the appearance in the new settings-menu.

- **UI panels**:
	- Create your very own panels, freely arranged (free and idle settlers, builders, diggers, goods, weapons, food, fighting strength, mana, buildings, game time, peacetime, ...).
	- Rightclick on a value jumps to it.
	- Leftclick an icon to build or request that entity, works for everything (buildings, tools, settlers, vehicles).
	- Parts of S4's GUI can be hidden (**Escape always brings them back**).

- **Chat recipients at the game start**: all / allies / enemies. Every new or loaded game starts with it, while typing an icon shows who gets the message, **Tab / Shift+Tab** switches the recipients while typing.

- **New hotkey system**:
	- It's a complete overhaul of the old system, but you can just use it as before, no action needed. **Your old/current hotkeys are copied over**.
	- **One key, different actions** depending on the **context**: what is selected, what is under / next to the mouse (own / allied / enemy, water, tree, stone, grain, ...), the open menu, lobby or menus. Modifiers count exactly (Ctrl+Shift+X is not Shift+X); press, release, tap, double tap or hold.
	- It adds a lot of new functionality and keys, e.g. destroy and rebuild a building at once. For more details checkout the new Hotkeys GUI.
	- A few examples of possible configurations now:
		- **Hotkeys on hover** too, no need to select buildings anymore.
		- **Box, lasso, rotated box and brush** (Alt+N / L / K / B, ^ held = lasso): keys pressed while dragging work on **all own buildings in the area** (tear down, paste, pause, priority, templates).
		- **Filter the selection**: Shift+1..9 keeps only swordsmen / bowmen / special units / level 1..3 / without order / wounded / on patrol, Ctrl+Shift+1..9 removes them. Spells with 1..8 while priests are selected.
		- **Find what is missing**: Alt+F tool, Alt+U worker, Alt+J soldier, Alt+H raw material, Alt+M any of them.
		- **Templates**: storage areas (1..4), barracks, tool and weapon smiths, marketplaces and harbors (set them up in the editor). Pressing again takes them off.
		- **Pipette**:  Q as pipette over an own building or **by what is under the mouse** (water -> fisher, tree -> woodcutter, stone -> stonecutter, signs -> mine, grain -> farm, ...). Del tears down without asking (Ctrl+Z builds it again), Ctrl+Shift+W tears down and rebuilds it on the same spot.
		- **Undo / redo** (Ctrl+Z / Ctrl+Shift+Z): settings, placing, tearing down (the building comes back as construction site with its settings) and selection. The camera jumps there.
		- **Copy / paste building settings** like Factorio: Shift+right click copies, Shift+left click pastes (hold and drag over several buildings). Ctrl+C / Ctrl+V places a copy **with all settings**, Ctrl+wheel goes through older copies. Ctrl+C / Ctrl+V with **units copies their orders (waypoints, patrol, pioneer path)**.
		- **GUI broadcasting**: Ctrl + click applies to all buildings of the type in the same state, Ctrl+Shift + click to all of the type (tearing down too; towers and castles only if S4 allows it). Right click on the working area button resets it.
		- **Help**: hold Alt, Shift or Ctrl for 1 s to see what can be pressed now, Ctrl+# lists all active keys. Messages next to the mouse, sounds and markers show what a key did.
		- Keys in **menus and the lobby**: 1..8 slot, Space ready, Enter start (host), arrow left / right = back / forward. S4's own keys (F1..F7, Print, Alt+Enter) can be moved or removed.
		- Settings window **Shift+F5**, editor **Ctrl+F5**: saving in the editor reloads the keys in the game at once.
		- **Amounts in production menus**: Shift+right click on an entry copies its amount, Shift+left click pastes it (e.g. "infinite" from swordsmen 3 to bowmen 3). Barracks, smiths, vehicle hall and shipyard.

- **Hidden random map and anonymous lobby**:
	- Random map menu "show map" off: the lobby shows S4's "?" picture instead of the map, the key is masked.
	- Shuffle button of the host (above the race column): start positions (per team or teams drawn), colours, races, star names instead of the real ones, AIs included or not.
	- The end statistics show the real names with "Reveal names".
- Pioneer menu options: enable "Pioneers take land of allies" (per *player*) and assign pioneers to already existing paths.
- **Ubisoft Connect** goes back into the tray after S4 ends instead of popping up.
- **Zoom for SU windows**: one size for all SU windows in the lobby and the end statistics (magnifiers and percent in the title bar). The "Change Settings" window can be moved.
- **Replays** (still a debugging feature) as standalone files. Adds **screens of players as frames on the map and minimap**.
- Translations: adds german texts for everything that was english only so far, menus, notifications, errors, etc. It's an automatic AI-translation though, so if you find any errors or room for improvement, please report them. This allows other languages too, which will come at a later point.


# Changed
- Frame limit to the refresh rate of the monitor (HD-Patch) is *off* by default now, as some features are tied to the frame rate and slowed down that way, even if you monitor can not show more frames.
- **Tooltips** updated to use the current values of UBO and UBO-Test.
