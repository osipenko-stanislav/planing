import { useEffect, useState } from 'react';

const KEY = 'cu-staff-planning:prototype-version';
export function usePrototypeVersion() {
  const [version, setVersion] = useState<'base' | 'v2'>(() => {
    if (typeof window === 'undefined') return 'base';
    return sessionStorage.getItem(KEY) === 'v2' ? 'v2' : 'base';
  });
  useEffect(() => {
    const path = window.location.pathname.replace(/\/$/, '');
    if (path === '/2' || path.endsWith('/planing/2')) {
      sessionStorage.setItem(KEY, 'v2'); setVersion('v2');
    } else if (path === '' || path === '/planing') {
      sessionStorage.setItem(KEY, 'base'); setVersion('base');
    }
  }, []);
  return version;
}
