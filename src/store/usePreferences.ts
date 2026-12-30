import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExportFormat } from '../lib/db';

export type ViewportTheme = 'violet' | 'obsidian' | 'light';

interface PreferencesState {
  defaultFormat: ExportFormat;
  viewportTheme: ViewportTheme;
  pixelCursor: boolean;
  setDefaultFormat: (format: ExportFormat) => void;
  setViewportTheme: (theme: ViewportTheme) => void;
  setPixelCursor: (enabled: boolean) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      defaultFormat: 'GLB',
      viewportTheme: 'violet',
      pixelCursor: false,
      setDefaultFormat: (defaultFormat) => set({ defaultFormat }),
      setViewportTheme: (viewportTheme) => set({ viewportTheme }),
      setPixelCursor: (pixelCursor) => set({ pixelCursor }),
    }),
    { name: 'nihcas.prefs.v1' },
  ),
);
