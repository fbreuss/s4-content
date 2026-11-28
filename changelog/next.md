# Fixed
- Fixes a few FEs when clicking too fast through menus and lobbies.
- Fixes a few **Desyncs** (player leaves and becomes an AI, proper reload of internal s4-settings, **too many user-commands at once**, pausing a multiplayer game for more than 20 seconds).
- Performance improvements in the lobby.
- Fixes a s4-bug when loading: thieves, pioneers, geologists, gardeners and soldiers now properly continue their job where they were (thieves no longer lose their stolen goods). This also **fixes stuck pioneers on paths**.
- Fixes a loading error of toolsmith orders per eco-sector.
- Fixes the hunter message to behave as an original s4 message (timing, click at chat, reappear).
- Fixes sound spams in a few menus (e.g. big temples, trade ships, harbors).
- Fixes scrolling issues at the screen edge (especially top right corner).
- The advanced chat command "!kill" no longer breaks the map script.
- PT-Script: fixes issues with entities like geologists and pioneers working close to the wall.
- Old saves with different lobby-settings are properly loaded with the settings they were started with.
- Fixed **Antivirus issues** blocking s4u.exe for Bkav Pro and SecureAge. CrowdStrike Falcon, DeepInstinct and **McAfee** will hopefully be fixed my the manufacturers in the following days. If you still have problems, **add s4u.exe as exclusion** for the time being (or deactivate it - but don't forget to activate it again afterwards!).


# Added
- **Construction sites** are never paused and prioritized at the same time: pausing removes the priority, giving priority resumes the site. That's why there are some new hotkeys now (see below).
- **Building selection by footprint** (optional, default on): buildings are selected by their actual footprint, not their hotspot, making it much easier to select them based o their visual properties (e.g. storage areas). The overall *selection behavior or priority* was **not** changed, though.
- **Marketplaces and harbors** general improvements:
	- Fixes stuck trading piles. You can now always use all 8 piles for sending!
	- Goods without an active order are put down next to the marketplace. Valuable if you change something from infinite to zero and there were still goods at the marketplace.
	- Both buildings can have a **waiting-time** for donkeys/ships to wait until nothing changes anymore (there is no new good incoming/available that the current donkey/ship could pick up), shown as a **bar**. It will still go immediately if it's full or a request satisfied. Useful if you trade a limited resource as 'infinite' over a larger distance with few donkeys or just want the donkey/ship to wait for all tools of a toolsmith instead of it leaving with just a single item. **You can also send donkeys/ships immediately**. The timer can be adjusted in the marketplace/harbor UI.
- Adds a few new **Hotkeys** (check them out in the GUI):
	- Pause / priority: select the next building **of any type**, with the **same pause state** or the **same priority state**. Pause / resume **all** buildings, only construction sites or only finished ones.
	- Range displays: on / off per display, all ranges at once, unit range for whom / per team, open the settings window (see below).
- Debug Overlay: can be closed completely (x) and opened again in the in-game settings (game settings, third menu) or HD-Patch-settings ("Other").


# Changed
- **Range displays overhaul** (priests, spell area, tower land, shot range of towers, ranged units, war machines and war ships):
	- **Highly customizable**: drawn as **S4 markers** or as **areas** with colours per display: player colour, relation or a fixed one.
	- **Settings window** (HD-Patch-settings "Other" or hotkey *onRangeSettingsKey*): per display on / off, always on, for whom and the look.
	- Set the corresponding hold- and toggle-keys in the Hotkeys GUI (**Shift** by default).
	- Quicker updates, performance improvements and no more delay when showing the range of idle units.
- **Instant building points** appear right away, update much quicker, need less performance and stay there persistent if repeated placement was used (no flashing anymore).
- Multiplayer pause: chat-message is shown at once.
- Better Chat Symbols: added trojan ballista.