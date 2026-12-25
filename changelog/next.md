**This Release-mode is meant for feature-testing and -development only, do not expect stable games yet, features might even break in multiplayer!**
The features listed here are still under development and are subject to change.
**Changes** made here are mostly **UBO-Test-only** for now.
Some are still very much in the early stages of development, just to determine whether such a feature is even wanted in the first place, and if so, how it would be received in real-world use cases or how it could be made easier to use.
Please provide **feedback on Discord**.


# Fixed
- Fixed status icon overlay issues, sometimes not being shown properly (e.g. missing numbers on large buildings).
- Fixed issues with non-latin characters (e.g. Polish, Czech, Hungarian, etc.) with the HD-Patch, also on a Windows set to another language.
- Fixed sound issues (two music tracks playing at the same time; too loud sounds after tabbing out and in).
- Fixed **no sound at all** for some players: the game dropped its sound when the sound output did not open at the start, or after the microphone test of the voice chat.
- Fixed bugs with the new Hotkey system:
	- Priority keys select the next construction site if such a hotkey is issued on a finished building - **as it was before**. Works for hovered keys too.
	- Keys that select a finished building of a type (e.g. the tool smith) select its construction site as long as none is finished yet - **as before**.
	- S4's own keys (F1..F7, Print, Alt+Enter) were missing in some hotkey files: they are added once.
	- "?" opens the handbook again, as in the original game.
	- Fixes issues by simulated left-clicks selecting other entities too.
- Fixed a crash when leaving a game due to memory issues.
- Fixes freezes when the camera jumps far (minimap click, jump to a message) with the HD-Patch.
- Placing a **dark tribe building** could hang the game forever.
- **Random maps with mirroring** are **exact** mirror images now (there were several differences in the original game).
- **PT wall**:
	- Ships no longer cross the wall too early, war machines and warships no longer attack over it.
	- Spells can not be cast over the wall anymore and their effects stop at it. The range display of spells and units is cut at the wall.
- **Escape with hidden GUI parts** (UI panels): instead of showing everything again (miniview included), Escape opens a small menu: leave the game or show the hidden parts again. Escape also closes the settings menu (F8).
- Wrong directions and numbers in a few English mission texts of the original game (e.g. Vikings 2, Conflict mission 2, Settle mission 3).



# Added
**Please note: This is a very early test version intended solely to test FUNCTIONALITY rather than usability at this stage. The UI and actual features will be adjusted accordingly once they work.**

- **New multiplayer menu**: one list for all games (Ubisoft, SU server, LAN) with search, sorting, passwords and spectating. Choose at the bottom right over which server your new game runs. The normal Ubisoft games work as before.

- **SU server (FIRST TEST)**: play with rejoining after a lost connection, spectators and replays of all players. Start a server: Multiplayer > "Server ..." > "Start". It keeps running when you close the game.
> **WARNING - THIS IS ONLY A TEST. There is no central SU server yet: the PC of one player is the server.**
> - **Everybody has to be in the same network or in the same VPN** (e.g. **Radmin VPN**, free). Then the games appear in the list by themselves, **no port forwarding needed**.
> - **Without a VPN, over the internet: the host has to forward TCP port 8096** in the router to his PC, and the others enter his public IP address under "Server ...".
> - The host has to **allow the server in the Windows firewall**. If his PC is switched off, the game is over for everybody.
> - **Everybody needs this Testing version.** Only connect to servers of people you trust: a server sees the IP addresses and names of its players.
> - Do not want to test it? **Games over Ubisoft work as before**, just choose "Ubisoft" at the bottom right.

- **Ping wheel**: hold the **middle mouse button still** (or **Shift + middle mouse button**) and pull towards a kind of ping: **attack, help, gather, defend**. Your allies see its symbol at that spot. Released in the middle = the normal ping, right click or Esc = no ping. Change the keys in the Hotkey-GUI ('pingWheel').

- **Zoom to the mouse**: the mouse wheel zooms towards the mouse pointer instead of the screen center. On by default, can be switched off in the zoom settings.

- **Statistics for spectators and replays**: numbers and graphs of all players above the game while watching a replay or a live game (nothing shows in your own game).
	- Tables with several pages, graphs (total or per minute, players or teams) and shares per team.
	- Freely movable, resizable and lockable, in the look of the SU windows. Ready layouts (Standard, Small, Commentator) or your own.
	- Click a player to watch from his view, click a value to sort, right click a value to show it as a graph. **Numpad 0** shows / hides everything.

- **Hotkey-GUI**:
	- **Two presets**: "Normal" (the keys as before and what the game needs) and "Extended" (pipette, templates, selection keys, brush, drawing on the map, ping wheel and more). "Load preset" offers both.
	- **Hints** with moving examples from the game, to click through and search (top right). New hints pop up after an update.
	- A **version number** with the list of changes (top right).
	- Pause, priority and garrison also work by **pointing** at a building, switched on with one click.

- **Sound check** in the settings menu (F8, page "Sound"): shows what is wrong with the sound, two test tones, links to the Windows volume mixer and sound settings.


# Changed
- S4's search functionality (settler menu) now selects more than just the original limit of 100 units.
- No status icons for enemies anymore (only in replays or as spectator).
- **New hotkey files** (new players) get the "Normal" preset. Existing files keep all their keys. The spells on the number keys (priests selected) are not part of a preset anymore: existing files keep them.
- **UI panels** keep their size when the numbers grow. Weapons also show what is ordered at the weapon smith.
- The helper that sends **Ubisoft Connect** back into the tray after the game is rebuilt: fewer false virus warnings.
