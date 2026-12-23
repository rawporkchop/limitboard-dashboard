import { useEffect, useState } from 'react';

// Hash routing so GitHub Pages never needs a server-side fallback.
//   #oliver                                 team page
//   #oliver/<owner>/<stage>/<group>/<case>  one result
export function useHashRoute() {
  const read = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const caseHref = (team, owner, stage, c) =>
  `${location.search}#${[team, owner, stage, c.group, c.name].map(encodeURIComponent).join('/')}`;

export const teamHref = (team) => `${location.search}#${encodeURIComponent(team)}`;
