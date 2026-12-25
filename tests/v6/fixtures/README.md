# Legacy independent vault save

`v5-m12-vault-guardian.raw.json` was generated with **v5 commit `9c0f1c4`**, not the v6 migration code and not a player's localStorage. The historical `src/` tree was exported with `git archive` and its production `Campaign.ts` bundled in a temp directory. A guardian started an independent standard vault with `Campaign.newVaultGame`, registered each room's actual spawn IDs with `recordKills`, interacted with its objects, and entered the available next room through `enterRoom`. Killing the seventh room's boss generated the result receipt. No values were assigned into the resulting state.

The frozen save has a pending victory result, level 4, 558 runes, seven relics, and material counts of 39/5/1. It tests restore, import, durability and exactly-once rewards. **This is a save-domain simulation, not evidence of clear speed or live player combat.** The independent browser smoke uses it only as a representative old save.
