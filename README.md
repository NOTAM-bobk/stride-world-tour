# STRIDE: World Tour

**Live the life of a distance runner.** STRIDE: World Tour is a 3D arcade career running game for the web. Build a runner from high-school JV, race from 400 m to the 10,000 m and cross country, cross the globe for meets, outkick rivals, and turn a 52-week calendar into a Hall of Fame career.

Built with **React + Vite + TypeScript**, **Three.js** (React Three Fiber / drei), **Zustand** and **Tailwind CSS**. No backend — the career autosaves to the browser. Ships as a static site, ready for **Cloudflare**.

---

## Features

- **Career mode** — 4-step creation wizard (identity, kit style, athlete focus, review with live 3D runner), then a 52-week calendar of races, 16 weekly training actions across Run & Strength, Recovery & Body and Life & Career, energy, strain and injuries, GPA eligibility, coaches, sponsors, rivals and tour news. The home hub has big centred Race, Train, Team and Hall buttons that open full-screen menus. There is no back arrow in the top left: tap the active tab again to return home. The hub also has a one-click Quick Race for the default meet and one-tap access to the rank timeline and the Life screen.
- **Weekly goals and momentum streaks** — every week offers three short goals (training sessions, race day, podium, win, personal record, life activity, recovery or class) that pay XP and cash when claimed. Racing in consecutive weeks builds a Momentum streak: +2% race XP per week up to +20%, plus cash bonuses at 3, 5, 8, 12, 16, 20 and 30 weeks. Skip a week without a race and the streak resets. Goals stay the same all week, even after a promotion. The hub flags goals that are ready to claim and shows a badge when only one promotion check is left.
- **Athlete tab** — the first tab of the Train screen renders your runner in 3D: drag to turn, auto-spin, play their signature celebration, and read their bio, race-ready attributes (with gear bonuses), PRs, career snapshot and kit on show. Weekly training stays in the Attributes and Gear Locker tabs.
- **3D World Tour globe** — drag or flick to spin with inertia, scroll / pinch / +− to zoom, arrow keys to rotate, one-button re-center on home and reset. Pins and labels only respond on the near side of the Earth; 18 venues across the world rotate week to week (up to 9 meets per week). Pick a meet to see weather, travel, purse, entry requirements and rival presence.
- **14 events on 4 surfaces** — 200 m, 400 m, 600 m, 800 m, 1000 m, 1500 m, 2000 m and 3000 m steeplechase, 5000 m, 10,000 m, plus cross country 5K / 6K / 8K / 10K with four cross-country course layouts, on outdoor track, indoor arenas, steeplechase (barriers + water pits) and cross-country trails, and a 200 m indoor sprint layout.
- **Rank timeline** — click the rank on the home hub to open Road to the Top: a seven-step ladder strip, your current standing with progress bars for each promotion check, a Race next meet button, and a full rank timeline. Current and next rank cards open by default; tap any card to expand or fold its requirements, rewards (XP, field size, travel discount, side pay, promotion bonus) and perks.
- **Season timeline** — the Hall of Fame tab adds a Season by Season timeline built from your race history: age, rank reached, meets, wins, podiums, PRs, best finish, net cash, promotions and the top three highlights of each year.
- **Life off the track** — a BitLife-style Life screen with Happiness and Fame meters, 8 weekly activities (date night, family dinner, game night, spa day, social posts, party, charity, getaway) and 11 one-time lifestyle buys (home gym, mind coach, chef, physio, sports agent, rescue dog, wardrobe, watch, car, penthouse) that add stats, XP, prize money, strain relief or injury recovery.
- **Arcade racing** — stamina management, cruise/surge/kick efforts, mid-race kick timing, drafting, best-line steering, steeplechase jumps, weather and altitude effects, AI fields, personal-best ghosts, photo finishes and celebrations.
- **Progression** — 7 career ranks from High School JV to Olympic champion, promotions with bonuses, championships, Olympic heats and medal finals, year-end reviews, aging, retirement and a Hall of Fame with a trophy room.
- **Presentation** — procedural 3D athletes with kit/gear visuals, dynamic cameras (chase, first person, photo finish, celebration orbit), synthesized crowd and UI audio, an announcer with live captions, callouts, a minimap, a four-zone pace band (Easy / Cruise / Push / Redline), a jump timing ring and water-pit splash at steeplechase barriers, slipstream air ribbons while drafting, and a post-race podium with confetti for medal finishes.
- **High-poly models** — athletes are built from smooth, high-segment lathes, capsules, spheres and tori (24–36 radial segments): sculpted torso, face (eyes, brows, nose, mouth, ears), six hairstyles (including ponytails, braids, curls and locs), shaped arms with hands, rolled-hem shorts, calf-hugging socks and sculpted running shoes with laces, side stripes and spikes. Geometry is merged per material and cached once, shared by every runner. Scenes use layered high-poly conifers, rounded broadleaf canopies, bush clumps, merged spectator silhouettes, capsule steeplechase rails with taped stripes and rounded water-pit rims.
- **Layered materials** — every kit is built from stacked material layers generated on canvas and cached by colour: a colour print (side panels with piping, back sash, shoulder yoke, sleeve caps and cuffs, chest pinstripes, shorts side stripes and hem band, sock cuff and accent rings, shoe heel counter, eyestay, toe cap, side stripe and rand) over a bump relief (knit weave, breathable mesh holes, twill, ribbed knit, shoe mesh, hair strands and raised seams). Cloth uses physical fabric sheen and shoes add a clearcoat.
- **Height fog** — the three.js fog shader chunks are patched so mist follows the terrain height: density is highest at ground level and falls off with height, added up along the camera ray in closed form. Mist pools on the track and in the cross-country valleys, low slopes fade into the sky more than mountain peaks, and a light haze keeps far objects receding. Each lighting preset has its own density and the indoor arena gets a faint dark haze.
- **Photoreal-style surface textures** — track, pitch, trail, terrain, mountains, trees, rocks, stands and mud are baked on canvas as tileable colour + bump + roughness sets from fractal noise and cached: granular terracotta and blue rubber tracks, mown two-band turf, wild meadow grass (also the cross-country terrain), packed dirt trail with worn centre, ruts and pebbles, grass-fringed verge, glossy cracked mud, snow-capped mountains with slate ribs and forest feet, furrowed bark, speckled granite, concrete with formwork lines and pitting, plus needle and leaf detail maps for foliage.
- **Accessibility & comfort** — volume sliders, announcer / captions-only modes, camera default, head-bob and screen-shake toggles, colorblind-friendly line cues, three difficulty levels, keyboard and touch controls.
- **Saves** — autosave in `localStorage`, plus export / import to a JSON file.

---

## Run locally

Requires **Node.js 18+** (Node 20 recommended).

```bash
npm install
npm run dev       # http://localhost:3000
```

Build and preview the production bundle:

```bash
npm run build     # type-check + vite build → dist/
npm run preview   # http://localhost:4173
```

---

## Deploy to Cloudflare

The app is a static single-page bundle with an assets-only Worker config (`wrangler.jsonc`) that serves `dist/` and falls back to `index.html`.

### Option A — Wrangler CLI (from your machine)

```bash
npx wrangler login   # once, opens the browser
npm run deploy       # runs `npm run build` then `wrangler deploy`
```

Try the setup without uploading anything first:

```bash
npm run deploy:dry
```

### Option B — Cloudflare dashboard (Git-connected build)

1. Push this repository to GitHub.
2. In the Cloudflare dashboard go to **Workers & Pages → Create → Import a repository** and pick the repo.
3. Build command: `npm run build` · Build output directory: `dist`.
4. Deploy. Every push to `main` rebuilds the site.

The Worker name in `wrangler.jsonc` is `stride-world-tour`; rename it there if you want a different subdomain.

> Any static host (Cloudflare Pages, Vercel, Netlify) also works: build command `npm run build`, output `dist`.

---

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer left / right | `A` / `D` or `←` / `→` | drag the left stick ◀ ▶ (analog) |
| Surge (hold) | `W` or `↑` | push the left stick **up** (hold) |
| Tuck / draft | `S` or `↓` (also `E`) | pull the left stick **down** (hold) |
| Kick (one-shot) | `Shift`, `K` or `F` | **KICK** button, right side (tap) |
| Jump | `Space` (steeplechase) or `J` | **JUMP** button, right side (tap) |
| Kick (alternate) | `Space` on track & cross country | — |
| Camera | `C` | camera button |
| Ghosts | `G` | ghost button |
| Pause | `Esc` or `P` | pause button |

**Race tips**

- Push the stick up (or hold **SURGE** on a keyboard) the instant the gun fires for a perfect start.
- Cruising is cheap; surging burns energy; a red warning means you are about to blow up.
- Sit behind a rival to **draft**, and hug the inside line for a **best-line** bonus.
- The kick gauge fills during the race. Kick when it is **READY** for a finishing burst.
- In the steeplechase, jump when the ring on the track turns gold (the prompt flips to **JUMP NOW!**) — missed barriers cost speed and energy, and the water pit throws up a splash.

---

## Project structure

```
src/
  App.tsx                  screen state machine, modals, toasts, audio sync
  data/                    events, ranks, venues, gear, coaches, sponsors, countries, announcer lines
  simulation/              calendar/meet engine, race physics, AI bots, progress, injuries, ghosts, race setup
  race/                    RaceScreen, R3F RaceWorld (director + camera), RaceHUD, MobileControls, PostRaceScreen
  scenes/                  GlobeScene, TrackScene, CrossCountryScene, RunnerModel, runnerGeometries, athleteTextures, worldTextures, heightFog, GhostRunner, sky/textures/geometry
  ui/                      TitleScreen, CreationWizard, CareerHub, GameHeader, GlobeScreen, TrainScreen, TeamScreen, HallOfFameView, SettingsModal
  store/                   Zustand stores (game, UI, race HUD, settings)
  audio/                   Web Audio engine (crowd, footsteps, UI, pistol) and announcer
  utils/                   formatting, hashing, save helpers
public/                    icons, manifest, optional audio assets
wrangler.jsonc             Cloudflare assets-only Worker config
```

### How it works

- **Simulation first.** Races are driven by a deterministic engine (`src/race/raceEngine.ts`): positions, energy, kick gauge, drafting, best lines, jumps and AI opponents run in track-space metres. Three.js only renders the state, so the same rules power every camera angle and ghost.
- **Compressed courses, real times.** Long events run on compressed looping courses so a 10,000 m race lasts under two minutes, while results show official distances and realistic times.
- **Calendar & career.** `src/simulation/calendarEngine.ts` builds each week's meets from rank, season (cross country → indoor → outdoor), venue unlocks, weather and rivalries. `src/store/useGameStore.ts` applies race results: XP, prize money, rating, records, promotions, athlete aging and Hall of Fame scoring.
- **Save format.** Versioned JSON in `localStorage` (zustand persist). Settings → Export/Import moves a save between browsers.

---

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 3000 |
| `npm run build` | Type-check (`tsc --noEmit`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript check only |
| `npm run deploy` | Build and deploy to Cloudflare with Wrangler |
| `npm run deploy:dry` | Build and run `wrangler deploy --dry-run` |
