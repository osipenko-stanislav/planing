import { useState } from 'react';

const KEY = 'cu-staff-planning:prototype-version';
export function usePrototypeVersion() {
  const [version] = useState<'base' | 'v2'>(() => {
    if (typeof window === 'undefined') return 'base';
    const path = window.location.pathname.replace(/\/$/, '');
    if (path === '/2' || path.endsWith('/planing/2')) return 'v2';
    return sessionStorage.getItem(KEY) === 'v2' ? 'v2' : 'base';
  });
  return version;
}
export function setPrototypeVersion(version: 'base' | 'v2') {
  if (typeof window !== 'undefined') sessionStorage.setItem(KEY, version);
}
