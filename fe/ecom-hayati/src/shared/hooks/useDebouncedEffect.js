import { useEffect, useRef } from 'react';

export default function useDebouncedEffect(effect, deps = [], delay = 300) {
  const effectRef = useRef(effect);
  effectRef.current = effect;

  useEffect(() => {
    const timer = setTimeout(() => {
      effectRef.current();
    }, delay);
    return () => clearTimeout(timer);
  }, [...deps, delay]);
}
