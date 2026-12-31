Still meant for feature-testing only: do not expect stable games yet. Please provide **feedback on Discord**.


# Added
- **A desync no longer ends the game.** All players load the state of the host in the running game and play on from the same moment, without the menu or a new lobby. It takes about 3 seconds.
  - **After a desync it happens by itself**, at most 3 times in 10 minutes. A message in the chat says so, there is nothing to do. In games over Ubisoft only in UBO and UBO Test.
  - The host can also start it at any time: **"Manage the game" > "Synchronise the game"** (SU server and LAN). The game does not have to be paused.
  - **Spectators** get the same state and go on watching. On the SU server and in LAN games a spectator whose picture deviates from the game is synchronised by itself too: at most 3 times in 10 minutes when only AI players are in the game, once when others play, as they all wait for it.
  - Recordings go on, too: replays contain the synchronisation.
  - The logs of a desync are still uploaded after the game, now in UBO too, so that the causes can be found.


# Fixed
- **Desync warning at the start of a game**: the buildings of the host could have other values than those of the other players in the first game after the start of S4.
- **S4ModApi 2.3.3**:
  - The error "couldn't find pattern: ..." followed by "Fixes could not be applied", which stayed until the PC was restarted.
  - Slow maps with many scripts, and a crash when leaving a map.

# Changed
- **Menus**: the tabs with the maps ("Custom maps" etc.) open much faster, in single player and multiplayer. Only new and changed maps are read. With the HD Patch the random map menu opens without the pause at the first time.
- **SU server**: the connection is encrypted now.
- **S4 Settings 1.0.9** comes with the mod files now:
  - A failed step while installing the mod files, e.g. a damaged zip, no longer skips the other ones like the HD Patch. When the Settlers United plugin itself cannot be installed, a message says so.
  - A failed download of the HD Patch keeps the one that is installed.
  - Own music without the file `SoundTracksCustom.cfg` no longer stops the start of the game.
  - **Automatic deletion of savegames**: the size limit (MB) for archives has an effect now. **With a limit set, old archives really are deleted.** Limits from 2048 MB on no longer delete everything.
- The tool for **the colors of the building points** comes with the mod files too.
