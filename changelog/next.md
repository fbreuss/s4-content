# Fixed
- **Fixes a lot of FEs** based on the latest reports.
- Fixes Desyncs due to different CPU architectures (e.g. VM/Parallel on ARM/Mac).
- **Huge performance improvements** mostly SU but original S4 parts too:
	- **Quicker saves".
	- Up to **x14 times speedup for path computation** of blocked units, e.g. when sending lots of units through tight passages, improving game performance a lot while **preserving original behavior**!
	- Settlers moving around vehicles.
	- Building points, especially when zoomed out.
	- General performance improvements of background tasks.
- Fixes Fog of War artifacts.
- Minimap pings are independent of FPS now.
- **Fixed Antivirus issues** blocking s4u.exe for the remaining vendors CrowdStrike Falcon, DeepInstinct and McAfee. If you still have problems, please **report it on discord**, and add s4u.exe as exclusion for the time being.
- Fixes a few SULib commands and Lua overflows.


# Changed
- **Toolsmith order list** is now **off by default** (original behavior). A **custom preset** can be switched on in the HD-Patch-settings ("UI Patches"), a launcher-setting will follow.