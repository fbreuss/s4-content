Still meant for feature-testing only: do not expect stable games yet. Please provide **feedback on Discord**.


# Fixed
- Fixes a few FEs.
- Desync in games with AI players.
- **Windows on ARM** (e.g. a Mac with Parallels): desyncs because of different calculations, very low FPS in UBO Test, and the crash right after the start of the last Preview. Not tested on such a PC yet, **feedback is very welcome**.
- The **multiplayer menu stayed empty**, and Ctrl+F1 did nothing there, when the debug overlay had been moved into its own window ("Pop-out").
- **Escape** closes only the window in front, e.g. the bug report in the multiplayer menu. It no longer leaves the menu or the lobby at the same time.
- Joining a host whose game runs **without Settlers United**: the message says so now. Before, it was "Same version, but the game files differ".
- The chosen network ("SU server", "LAN") changed back to Ubisoft when the host went from the lobby back to the map selection.
- A **hidden random map** was visible in the games list of the SU server.
- Spectators: **desync right at the start** when a different balancing was chosen in the own launcher than the one of the game (e.g. Classic and UBO Test).
- Spectators: whoever waited in the lobby for the permission was thrown out after 15 seconds with "No Settlers United data came from the host".
- Spectators: "Take over" did nothing once the received part was over, and took the player at the start of the next game that was watched.
- Spectators: the share of the land was always shown as 0. Drawings on the map were missing in replays.
- Hotkeys with the key `^` (left of 1), pressed while dragging a selection box, worked for one building only, e.g. "Demolish and rebuild" on Alt+^.


# Added
- **Report a bug** in the menus and the lobby too: the **ladybird at the top left**, as in a game, also in the statistics after a game. **Problems, suggestions and your own ideas are just as welcome!**

- **New Lobby-Settings window** (work in progress) with favourites, search, new options and templates.
  - New options are marked, and changes can be undone (Ctrl+Z, Ctrl+Y).
  - A click on a value opens the list, Ctrl+click allows an own value, e.g. 13 minutes of peacetime. Right click sets the default.
  - UBO and UBO Test:
    - Saboteurs destroy construction sites
    - Precision of geologists (distance of the signs, exact starting point), new in UBO
  - Only UBO Test:
    - Pioneer paths
    - Market rework (donkeys and trade ships can return, a good may use all 8 piles)
    - Allied AI takes no land from humans (off by default)
    - Workers drop their tool when they die (off by default)
    - Workers drop their tool when their building is lost (off by default)

- **Hotkey editor 0.1.1**:
  - **Profiles** at the top left: several sets of keys side by side, changed with a click, even in the middle of a game. A new profile starts as a copy of the current one, with "Normal" or with "Extended".

- **Messages between spectators and the host** (SU server and LAN): who waits for the permission to watch, or watches the lobby, can write to the host. The host sees a blinking eye next to "Manage the game" when somebody asks to watch and a letter when somebody wrote, and can answer, allow, refuse or block. The message window can be moved, resized and scrolled, and a click next to it closes it. Whoever has already seen the running game cannot write any more. The messages are shown in the host's replay.

- **Spectators among themselves** (SU server and LAN): a chat window, pings and drawings with the usual keys while watching a game live, and in the lobby. The players never see any of it. The chat stays open until it is closed; while it is closed, a letter in the replay panel blinks for new messages. Pings and drawings of spectators are pink with an eye and the name, drawings also dashed. Chat, pings and drawings of the other spectators can be switched off in the replay panel. The game's own chat cannot be written in while watching.
- **Watching a team**: the screens, clicks, orders, pings and drawings of the players are shown for the team of the player shown only, with the omniscient view for all teams. The replay panel has a switch for all teams. On the minimap pings have the colour of the player.
- **Give up and watch** (SU server and LAN): who gives up or is defeated while others play on can stay as a spectator. The game goes on right there without loading, the AI takes over the settlement. He then writes, pings and draws with the other spectators, no longer with the players.
- **"Manage game" bar**: the button and the eye keep their place when the names of the spectators are shown, and the bar stays flush at the edge of the screen it was moved to.

- **Play on alone** (SU server and LAN): whoever was removed from a game can continue it alone, the AI takes over the other players.

- **Watching**: whoever was removed by the host can go on with the game alone at the end of the received part, the AI plays for the others. "Stop" while skipping to the live state, and Esc asks whether to stop watching.

- **Drawing on the map**: the time until the ping wheel opens can be set (page "Pings and drawing", or in the hotkey editor; 0 = never).

- **UI panels**: number of striking carriers.


# Changed
- The Settlers United pages of the **HD Patch menu** are gone. All of their options are in the **settings window (F8)**.
- **A lot of fixes are no longer limited to UBO Test**:
  - **In every game mode**: most fixes for crashes, freezes, desyncs, damaged or stuck goods, ships, storage areas, overlapping music, and the faster saving. Also the range displays, the health bar in the building menus, the number of donkeys in the settler overview, and arrows of pings in the fog of war.
  - **In Ultimate Overhaul (UBO)**: among others the leveling rework, builder and construction site improvements, pausing in multiplayer, the order list of the tool smith, ferries that unload everybody at once, settlers that walk around vehicles, smoke of damaged buildings, thieves that can steal from working buildings, and mirrored random maps that are exactly symmetrical.
- **Own presets** are active from the very first moment of a game, and are kept in savegames and replays.
- **Spectators**: whoever is refused or removed leaves the lobby and can ask again. "Block" is for the whole game. While waiting for the permission there is a "Cancel" button.
- **Windows of Settlers United**: windows that can be resized can be dragged at all four corners. A double click on an edge or corner sets the default size again.
- The games list, the spectator rules and "Manage the game" have a close button.
