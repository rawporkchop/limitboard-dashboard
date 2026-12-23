# limitboard-dashboard

Public status pages for the private `limitboard` repo, one per team. This repo holds
no project data: in the browser each page reads from the private repo's
`dashboard-data` branch through the GitHub API (layout: `shared/tools/SCHEMA.md` there).

- `/` lists the teams. `#oliver` and `#arthur` are the team pages.
- Click a result to open it: `#<team>/<owner>/<stage>/<group>/<case>` shows the result, the
  parts and nets it is about on the 3D board, and playback of its timeline if it has one.
- Teams are listed in `src/lib/config.js`.
- Playback understands every timeline kind (`pin`, `in`, `adc`, `i2c`, `log`, `state`, `pd`,
  `analog`, `check`) and top-level `series`: a checks summary, state machine and analog lanes,
  waveform plots, and an event list filtered by kind. Unknown kinds are listed raw.
  The parsing is in `src/lib/timeline.js` and `src/lib/plot.js` (no React, testable with node).

```
npm install
npm run dev          # http://localhost:5173/limitboard-dashboard/?demo#oliver
```

- `?demo` reads `public/sample/` (made-up board, statuses and timelines) instead of the private repo.
- In dev only, `?local=http://127.0.0.1:8000` reads a local folder laid out like the
  `dashboard-data` branch, for checking real board data without committing it.
- `scripts/check-public.sh` runs before every deploy and fails if design files or real
  board data get committed here.

The 3D view (`src/components/Board3D.jsx`) is adapted from `rawporkchop/pcb`: its grey
material restyle, lighting, camera and trace strips. Three.js loads only when a result is opened.

Auth: `src/lib/auth.js` is where it plugs in. For now it uses a fine-grained token with
read-only Contents access to `limitboard`, kept in localStorage.

Deploy: push to `main`, and `.github/workflows/pages.yml` builds and publishes it. Pages
source must be set to "GitHub Actions".
