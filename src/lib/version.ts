import { useEffect, useState } from 'react';

const KEY = 'cu-staff-planning:prototype-version';
const EVENT = 'prototype-version-change';
export function usePrototypeVersion() {
  const [version, setVersion] = useState<'base' | 'v2'>(() => {
    if (typeof window === 'undefined') return 'base';
    const path = window.location.pathname.replace(/\/$/, '');
    if (path === '/2' || path.endsWith('/planing/2')) return 'v2';
    return sessionStorage.getItem(KEY) === 'v2' ? 'v2' : 'base';
  });
  useEffect(() => {
    const update = () => setVersion(sessionStorage.getItem(KEY) === 'v2' ? 'v2' : 'base');
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return version;
}
export function setPrototypeVersion(version: 'base' | 'v2') {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(KEY, version);
    window.dispatchEvent(new Event(EVENT));
  }
}
