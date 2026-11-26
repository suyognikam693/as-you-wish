import { useEffect, useRef } from 'react';

const BLOCKED = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** Returns a ref to an object like { KeyW: true, Space: true } of currently held keys. */
export function useKeyboard() {
  const keys = useRef({});
  useEffect(() => {
    const down = (e) => {
      if (BLOCKED.has(e.code)) e.preventDefault();
      keys.current[e.code] = true;
    };
    const up = (e) => { keys.current[e.code] = false; };
    const clear = () => { keys.current = {}; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);
  return keys;
}
