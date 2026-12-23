// Where the private status lives. Each team's CI in the private repo pushes
// status/<team>.json to this branch.
export const config = {
  owner: 'rawporkchop',
  repo: 'limitboard',
  branch: 'dashboard-data',
  teams: [
    { id: 'oliver', name: 'Oliver' },
    { id: 'arthur', name: 'Arthur' },
  ],
};

export const statusPath = (team) => `status/${team}.json`;
