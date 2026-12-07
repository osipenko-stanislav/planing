import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const KEY = 'cu-staff-planning:prototype-version';
const EVENT = 'prototype-version-change';

function readVersion() {
  return typeof window !== 'undefined' && sessionStorage.getItem(KEY) === 'v2' ? 'v2' : 'base';
}

export function usePrototypeVersion() {
  const { pathname } = useLocation();
  const onV2Home = pathname === '/2' || pathname === '/2/';
  const [version, setVersion] = useState(readVersion);

  useEffect(() => {
    const update = () => setVersion(readVersion());
    window.addEventListener(EVENT, update);
    update();
    return () => window.removeEventListener(EVENT, update);
  }, []);

  useEffect(() => {
    if (onV2Home && readVersion() !== 'v2') setPrototypeVersion('v2');
  }, [onV2Home]);

  return onV2Home ? 'v2' : version;
}

export function setPrototypeVersion(version: 'base' | 'v2') {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(KEY, version);
    window.dispatchEvent(new Event(EVENT));
  }
}
