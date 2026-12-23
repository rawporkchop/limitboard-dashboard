# limitboard-dashboard

Public status pages for the private `limitboard` repo, one per team. It holds no
project data: in the browser each page reads `status/<team>.json` from the private
repo's `dashboard-data` branch through the GitHub API.

- `/` lists the teams. `#oliver` and `#arthur` are the team pages.
- Teams are listed in `src/lib/config.js`.

```
npm install
npm run dev          # http://localhost:5173/limitboard-dashboard/?demo#oliver
```

`?demo` loads `public/sample/<team>.json` (placeholder data) instead of the private repo.

Auth: `src/lib/auth.js` is where it plugs in. For now it uses a fine-grained token with read-only Contents access to `limitboard`, kept in localStorage.

Deploy: push to `main`, and `.github/workflows/pages.yml` builds and publishes it. Pages source must be set to "GitHub Actions".
