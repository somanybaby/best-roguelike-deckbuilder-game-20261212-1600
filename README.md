[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/somanybaby/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/somanybaby/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

# Cindervault Descent — 烬窖深潜

A complete roguelike deckbuilder that plays offline in a desktop browser. You are the Wickbearer, descending a drowned furnace-vault: seven rows of rooms on a seeded map, turn-based card combat against enemies whose intents are always shown, and a deck that grows after every fight — until the Furnace Heart at the bottom.

## How a run plays

- **A map of rooms that ends a run**: 7 rows of branching rooms (battles, an elite, mysteries, a rest hollow, treasure vaults) generated from the run's seed, ending at the Furnace Heart boss. Victory and defeat both close the run with a full summary.
- **Real deckbuilding**: an 11-card starter deck (Ember Slash, Wick Guard, Ignite, Twin Fang), 20 distinct cards in the reward pool (attacks, skills and powers — Burn synergies, Block-bash, Strength, Thorns, card draw, energy), and after every battle you pick 1 of 3 cards or skip. Rest hollows heal or hone a card to its + version.
- **Readable combat**: 3 Energy a turn, draw 5, discard and reshuffle; every enemy shows its intent (damage, block, buff, debuff, singe) with its move name before it acts. Burn ticks at end of turn, Weak dulls attacks, Block carries only within the turn.
- **The Ash Forge**: a guaranteed shop room mid-descent sells cards by rarity, a relic, and a starter-card melt-down — embers always have somewhere to go. Rest hollows let you choose which card to hone.
- **Relics & events**: six relics (Warm Coal, Iron Lantern, Ember Jar, Sharp Wick, Thick Gloves, Phoenix Pin) from elites, vaults and events; four multi-choice mystery events with real trade-offs, including one that summons an elite.
- **Five enemy kinds plus a boss**, all drawn procedurally on canvas: Soot Imp, Cinder Hound, Gloomshroud, Kiln Golem, Ash Mother, and the pulsing Furnace Heart.
- All art is drawn in code and all sound is synthesised live with WebAudio (hits, clangs, burn crackle, reward chimes, victory arpeggio). No files, no network.

## Controls

| Action | Input |
| --- | --- |
| Enter a room | Click a glowing map node |
| Play a card | Click it (then click an enemy if it needs a target), or press 1–7 |
| End turn | Click END TURN, or Space / Enter |
| View deck | Click "View deck", or press D |
| Sound on/off | M |
| Play again | R on the victory/defeat screen |

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Everything is static files under `game/` — no build step, no network requests. Add `?seed=NAME` to replay a run's map, or `?shot=play&seed=1` for the staged screenshot scenes.
