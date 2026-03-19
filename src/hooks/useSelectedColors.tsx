import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ColorSample } from '../types/color';

interface SelectedColorsState {
  a: ColorSample | null;
  b: ColorSample | null;
  pushColor: (color: ColorSample) => void;
  clear: () => void;
}

const SelectedColorsContext = createContext<SelectedColorsState | null>(null);

export function SelectedColorsProvider({ children }: { children: ReactNode }) {
  const [a, setA] = useState<ColorSample | null>(null);
  const [b, setB] = useState<ColorSample | null>(null);

  const pushColor = useCallback((color: ColorSample) => {
    // POC behavior: first sample fills A, second fills B, subsequent samples replace B.
    // This keeps the UI predictable without introducing more complex selection UX.
    if (!a) {
      setA(color);
      return;
    }
    if (!b) {
      setB(color);
      return;
    }
    setB(color);
  }, [a, b]);

  const clear = useCallback(() => {
    setA(null);
    setB(null);
  }, []);

  const value = useMemo(() => ({ a, b, pushColor, clear }), [a, b, pushColor, clear]);
  return <SelectedColorsContext.Provider value={value}>{children}</SelectedColorsContext.Provider>;
}

export function useSelectedColors() {
  const ctx = useContext(SelectedColorsContext);
  if (!ctx) throw new Error('useSelectedColors must be used within SelectedColorsProvider');
  return ctx;
}

