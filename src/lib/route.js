import { useEffect, useState } from 'react';

// Hash routing (#oliver) so GitHub Pages never needs a server-side fallback.
export function useHashRoute() {
  const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
