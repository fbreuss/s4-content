**Preview now has everything of Testing version 20 and continues it**: the release version Testing is gone, choose **Preview** in the launcher to keep testing. Still meant for feature-testing only: do not expect stable games yet. Please provide **feedback on Discord**.


# Fixed
- Spectating a game of a player with a space or "+" in the name: the stream was refused, the spectator waited forever.
- A spectator can stop waiting ("Stop watching", at the end "Close"); afterwards the new multiplayer menu is there again without restarting the game.
- A game over the SU server was listed twice (once as a Ubisoft game "not reported yet").
- "Manage the game" and the eye can be moved by dragging the button itself.
- An error box of the multiplayer menu with 8 or more games in the list ("conflicting ID").



# Added
- **SU server (test)**: games over the Settlers United **test** server, with rejoining after a lost connection, spectators and replays of all players. Choose "SU server" at the bottom right of the multiplayer menu when you create a game. **Nothing to start, no VPN, no port forwarding.**
> **WARNING - THIS IS ONLY A TEST.**
> - The SU server is a **test server**: it can be gone for a while, and a game on it can be lost.
> - **Everybody needs this Preview version.**
> - Everybody who uses the server sees all games on it. The server sees the IP addresses and names of its players, and keeps the recordings of the games for 14 days.
> - Do not want to test it? **Games over Ubisoft work as before**, just choose "Ubisoft" at the bottom right.

- **Ping** at the top left (between the FPS and the bug button) in games over the SU server or LAN: the time to the server and back, green, yellow or red.

- **Game interrupted** (somebody lost the connection): your own state ("Ready" or "Not ready yet") stands out at the top, with how many are ready.

- **Bug reports** contain the network logs: the server's lines of your game, and the log of a server on your PC if one ran.


# Changed
- "Server ..." in the multiplayer menu no longer starts a server on your PC: everybody plays on the Settlers United test server. The address of another server can still be entered there.
- **Spectators of your games**: at first "on request" with a delay of 30 s. Change it in "Manage the game": your choice stays for your next games.
- **Network delay** over the SU server or LAN: measured automatically during the game, whatever is set in the lobby. If the host changes it in the game, that value stays.
- The SU server appears in the multiplayer menu much faster.
