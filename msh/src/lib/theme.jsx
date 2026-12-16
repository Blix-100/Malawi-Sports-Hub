import { createContext, useContext, useEffect, useState } from 'react';
const C = createContext({}); export const useTheme = () => useContext(C);
const init = () => { try { const s = localStorage.getItem('msh_theme'); if (s) return s; } catch {} return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; };
export function ThemeProvider({ children }) {
  const [theme, set] = useState(init);
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('msh_theme', theme); } catch {} }, [theme]);
  return <C.Provider value={{ theme, toggle: () => set(t => t === 'dark' ? 'light' : 'dark') }}>{children}</C.Provider>;
}
