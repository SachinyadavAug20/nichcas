import { useCallback } from 'react';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useShallow } from 'zustand/react/shallow';
import { useDockStore } from '../../store/useDockStore';
import { playSfx } from '../../lib/soundFx';

/**
 * Floating bottom-center OS 9 Minimized Dock.
 * Shows windows that were closed via the × control as cute "Restore [WINDOW.APP] ↗" pills.
 * Clicking a pill pops the window back (via its onRestore callback) and removes it from the dock.
 */
export function MinimizedDock() {
  const { items, restore } = useDockStore(useShallow((state) => ({ items: state.items, restore: state.restore })));

  const handleRestore = useCallback(
    (id: string) => {
      playSfx('pop');
      restore(id);
    },
    [restore],
  );

  if (items.length === 0) return null;

  return (
    <div className="minimized-dock" aria-label="Minimized windows">
      <span className="minimized-dock__label">MINIMIZED</span>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="minimized-dock__pill"
          aria-label={`Restore ${item.label}`}
          title={`Restore ${item.label}`}
          onClick={() => handleRestore(item.id)}
        >
          <RotateCcw size={11} aria-hidden="true" />
          <span className="minimized-dock__label-text">{item.label}</span>
          <ArrowUpRight size={11} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
