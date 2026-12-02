# PokéCatch Rush

A fast-paced, mobile-first 3D creature-catching arcade game built with **TypeScript**, **Three.js**, and **Vite**.

**Live Demo:** https://chernandezweb.github.io/poke-catch-rush/

## Features

- **Real-Time 3D Arcade Gameplay:** Procedural Three.js creatures, animated biomes, and instant tap/click catching mechanics.
- **Progression & Economy:** Upgrade ball catch rates, shiny spawn odds, round timers, and coin multipliers while hatching eggs and unlocking new worlds.
- **Collection Dex & Mini-Games:** Track discovered species (including shiny variants) and play bonus mini-games.
- **Zero-Install Web Experience:** Optimized for both mobile touchscreens and desktop browsers with synthesized Web Audio feedback and i18n support.

## Tech Stack

- **Language:** TypeScript
- **3D Rendering:** Three.js (WebGL)
- **Build Tool:** Vite

## Project Structure

```text
poke-catch-rush/
├── public/            # Static assets
└── src/
    ├── main.ts        # Application bootstrap and UI bindings
    ├── game.ts        # Core arcade loop, spawn timing, and scoring
    ├── world.ts       # Three.js 3D scene, lighting, and creature meshes
    ├── catalog.ts     # Creature definitions, worlds, and rarity tables
    ├── minigames.ts   # Bonus mini-game mechanics
    ├── state.ts       # Upgrades, egg progress, Dex, and persistence
    ├── audio.ts       # Web Audio API sound synthesis
    └── i18n.ts        # Localization
```

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
