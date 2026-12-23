# Progress

Current status is in [DEVELOPMENT_PROGRESS.md](../DEVELOPMENT_PROGRESS.md); checks are in [final-evidence.md](final-evidence.md).

Decisions:
- Positions are never invented. A place without a source is marked approximate, or left out.
- Google Maps is not used: its terms do not allow copying map content into a game.
- Missions keep their earlier vehicle counts (`MISSION` in `Game.ts`), because safety scores and medal times depend on them.
- Trains come every 30-60 s; a shorter gap kept the crossings closed and jammed the town.
- Two carriageways of one highway are drawn as one road.
