# MOBA GM (local variant)

A private, local-only esports (MOBA, 5v5) manager built on top of the Basketball GM code. Per LICENSE.md, it must not be hosted for other people.

## Running

Requires Node 24 and pnpm 12 (see `engines` in package.json).

```
pnpm install
SPORT=moba pnpm run dev
```

On Windows PowerShell:

```
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1"
pnpm install
$env:SPORT = "moba"
pnpm run dev
```

Then open http://localhost:3000. MOBA GM leagues are stored in separate IndexedDB databases (`moba-meta`, `moba-league<lid>`), so they don't mix with Basketball GM leagues on the same localhost.

## How it works

- `SPORT=moba` builds the basketball code with `__SPORT === "basketball"` and `__MOBA === true`.
- `bySport({...})` accepts an optional `moba` key. For moba builds it uses `moba`, then falls back to `basketball`, then `default`.
- Files in `public/moba` override files from `public/basketball`.

## Roadmap

1. [x] Scaffold: register `moba`, build and create a league
2. [ ] Positions (Pos1-5), roster size, player ratings and ovr
3. [ ] Original hero pool and draft phase
4. [ ] Match simulation (laning, mid game, teamfights, objectives), Bo1/Bo3/Bo5 series
5. [ ] Stats (K/D/A, GPM, XPM, last hits), box score, play-by-play
6. [ ] Settings (series format, etc.)
