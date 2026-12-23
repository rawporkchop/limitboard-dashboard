# limitboard-dashboard

Public status page for the private `limitboard` repo. It holds no project
data: in the browser it reads `status.json` from the private repo's
`dashboard-data` branch through the GitHub API.

```
npm install
npm run dev          # http://localhost:5173/limitboard-dashboard/?demo
```

`?demo` loads `public/sample/status.json` (placeholder data) instead of the private repo.

Auth: `src/lib/auth.js` is where it plugs in. For now it uses a fine-grained token with read-only Contents access to `limitboard`, kept in localStorage.

Deploy: push to `main`, and `.github/workflows/pages.yml` builds and publishes it. Pages source must be set to "GitHub Actions".
