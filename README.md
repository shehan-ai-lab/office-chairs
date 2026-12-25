# Office Chair Chase 3D

A 3D office chair racing game for the browser. Race four coworkers around the
desks, kick them over, and throw paper balls at them.

AI-generated experiment, not production code.

**[Play it in your browser](https://shehan-ai-lab.github.io/office-chairs/)** (needs a keyboard)

## Run

```bash
npm install
npm run dev
```

Then open the URL that Vite prints.

## Modes

- **Circuit**: two laps, five racers
- **Sprint**: one fast lap
- **Drag Race**: one long straight
- **Time Attack**: just you and the clock
- **Elimination**: last place is knocked out every 10 seconds
- **Demolition Derby**: most knockouts in 60 seconds wins

Races earn coins for chair upgrades, paint jobs and hats. Progress is saved in
your browser.

## Controls

| Key | Action |
|---|---|
| `W` `S` | Drive |
| `A` `D` | Steer |
| `Space` | Drift |
| `Shift` | Nitro ram |
| `E` | Front kick |
| `Q` | Side kick |
| `C` | Throw a paper ball |
| `Esc` | Pause |
| `R` | Restart |
| `M` | Sound on/off |

Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev).
