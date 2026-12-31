import { create } from 'zustand';

export interface DockItem {
  id: string;
  label: string;
  tone: string;
  onRestore: () => void;
}

interface DockState {
  items: DockItem[];
  minimize: (item: DockItem) => void;
  restore: (id: string) => void;
  isMinimized: (id: string) => boolean;
}

export const useDockStore = create<DockState>((set, get) => ({
  items: [],
  minimize: (item) =>
    set((prev) => ({
      items: [...prev.items.filter((i) => i.id !== item.id), item],
    })),
  restore: (id) => {
    const item = get().items.find((i) => i.id === id);
    item?.onRestore();
    set((prev) => ({ items: prev.items.filter((i) => i.id !== id) }));
  },
  isMinimized: (id) => get().items.some((i) => i.id === id),
}));
