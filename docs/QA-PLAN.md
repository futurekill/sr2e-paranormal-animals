# QA plan — Paranormal Animals of Europe

## Every release
- [ ] `node tools/gen-critters.mjs` reports "every critter resolved to real portrait art ✓".
- [ ] `npm run build-packs && npm run validate && npm run lint` pass (validate also checks NPC form blocks).
- [ ] In Foundry, the Paranormal Animals compendium lists 59 critters and opens a sheet without errors.

## Reaction (0.3.1)
- [ ] `npm run validate` checks every critter's ⌊(Q + I) ÷ 2⌋ + reaction.mod equals its printed Reaction (0 mismatches).
- [ ] Drag the Wild Hunt Leader in: Reaction 10, Initiative 10 + 3D6.

## Kludde forms (0.3.0)
- [ ] Drag the Kludde in: the printed block is canine (B5 Q6 S4, R4, 3D6). *Forms* lists Avian and Feline.
- [ ] Shift to Avian: B3 Q6 S2, R4, 3D6. Shift to Feline: B2 Q6 S2. Printed form brings back B5 S4.

## Foundry v14
- [x] On 14.369 every pack opens with no invalid entry (2026-12-19). Repeat on each new v14 build the table moves to.
