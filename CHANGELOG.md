# Changelog

## 0.3.2 — 2026-12-19

- Verified on Foundry v14 (14.369): every compendium entry loads there. Foundry v13 still works. No content
  changes.

## 0.3.1 — 2026-10-30

### Fixed
- **39 critters showed a Reaction below the book's.** The system always works an NPC's Reaction
  out as (Quickness + Intelligence) ÷ 2 plus a modifier, and the modifier was 0, so the printed
  value was ignored. Each critter's modifier now lands on its printed Reaction, and Initiative
  follows. Examples: Wild Hunt Leader 10 (was 7), Huntsman 8 (was 6), Brocken Bow 6 (was 3).
  Critters already placed in a world keep the old value; re-import them from the compendium.

## 0.3.0 — 2026-10-29

### Added
- **The Kludde can change form** (p.67). Its sheet is the canine form, and the avian and feline
  forms are under *Forms*: Avian B3 Q6 S2, Feline B2 Q6 S2, each with I2 W6 R4 and 3D6 Initiative.
  Requires sr2e 0.125.0 or later.

### Fixed
- The Kludde's notes listed the feline form's Strength as 1. The book prints 2.

## 0.2.0 — 2026-10-04

### Added — a portrait for every critter
- All 59 critters have a painted portrait and token, replacing the placeholder
  icon. Each is based on the creature's illustration in the book where there is one,
  shown in its own habitat.
- Tokens keep their rotation locked, like the system's own creature portraits.

## 0.1.0 — Bestiary

First release. The complete *Paranormal Animals of Europe* (FASA 7112)
bestiary as SR2E critter actors — **59 creatures** (A through Appendix I faerie
critters), every stat block verified against the page renders, built for the `sr2e`
system.

The setting/flavour text is not imported — game statistics only.
