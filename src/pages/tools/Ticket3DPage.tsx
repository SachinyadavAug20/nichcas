import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Sticker } from '../../components/ui/Sticker';
import { RangeField, Segmented, Toggle, FieldShell } from '../../components/ui/Field';
import { SharedStage } from '../../engine/sharedStage';
import { StageShareBar } from '../../components/chrome/StageShareBar';
import { buildTicket, type TicketArt } from '../../engine/ticketBuilder';
import { ViralControls } from '../../components/share/ViralControls';
import { usePageTitle } from '../../lib/hooks';
import { cn, downloadBlob } from '../../lib/utils';
import { decodeRemix, remixUrl, type RemixState } from '../../lib/shareRemix';
import { toast } from '../../store/useToast';
import { GlobalDropOverlay } from '../../components/chrome/GlobalDropOverlay';
import type { LightingSettings, MotionSettings, MaterialTuning } from '../../lib/studioTypes';

/* ─────────────────────────────────────────────────────────────
   Tool 17 — 3D Holo Ticket & Receipt
   ───────────────────────────────────────────────────────────── */

const FOILS: Array<{ id: string; label: string; color: string; tone: 'mint' | 'pink' | 'lilac' | 'yellow' }> = [
  { id: 'holo-gold', label: 'Holo Gold', color: '#e8b04a', tone: 'yellow' },
  { id: 'holo-cyan', label: 'Holo Cyan', color: '#0fffc4', tone: 'mint' },
  { id: 'holo-magenta', label: 'Holo Magenta', color: '#ff7ec7', tone: 'pink' },
  { id: 'holo-violet', label: 'Holo Violet', color: '#b388ff', tone: 'lilac' },
];

const DEFAULTS = {
  mode: 'ticket' as const,
  eventName: 'NIHCAS LIVE 2027',
  date: '2027-06-14',
  seat: '042',
  row: 'VIP',
  vendor: 'NIHCAS INDIE STORE',
  items: [
    { name: "Today's Vibe", price: '$12' },
    { name: 'Shipped List', price: '$8' },
    { name: 'Peahen Sticker', price: '$5' },
  ],
  total: '$25',
  foil: 'holo-gold' as const,
  motion: { type: 'spinBob' as const, duration: 6, playing: true },
};

function defaultLighting(): LightingSettings {
  return { key: 1.9, fill: 0.5, rim: 2.0, temp: 'cool', tone: 'agx' };
}

export function Ticket3DPage() {
  usePageTitle('3D Holo Ticket & Receipt');
  const [searchParams, setSearchParams] = useSearchParams();
  const remix = decodeRemix(searchParams.get('remix') ?? undefined);

  const [mode, setMode] = useState<'ticket' | 'receipt'>(
    (remix?.preset as 'ticket' | 'receipt') ?? DEFAULTS.mode,
  );
  const [eventName, setEventName] = useState(remix?.text ?? DEFAULTS.eventName);
  const [date, setDate] = useState(String(remix?.params?.date ?? DEFAULTS.date));
  const [seat, setSeat] = useState(String(remix?.params?.seat ?? DEFAULTS.seat));
  const [row, setRow] = useState(String(remix?.params?.row ?? DEFAULTS.row));
  const [vendor, setVendor] = useState(String(remix?.params?.vendor ?? DEFAULTS.vendor));
  const [total, setTotal] = useState(String(remix?.params?.total ?? DEFAULTS.total));
  const [foil, setFoil] = useState(remix?.preset === 'ticket' ? (remix?.color ?? DEFAULTS.foil) : DEFAULTS.foil);
  const [peahenBadge, setPeahenBadge] = useState(false);
  const [simpleMode, setSimpleMode] = useState<'simple' | 'pro'>('simple');
  const [guide, setGuide] = useState<'1:1' | '9:16' | '16:9' | '4:5' | 'none'>('1:1');
  const [sceneKey, setSceneKey] = useState(0);
  const [droppedImage, setDroppedImage] = useState<string | null>(null);

  const handleImportImage = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setDroppedImage(reader.result as string);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, [setSceneKey]);

  // Receipt items (editable name + price).
  const defaultItems = remix?.params?.items ? (() => {
    try { return JSON.parse(String(remix.params.items)); } catch { return [...DEFAULTS.items]; }
  })() : [...DEFAULTS.items];
  const [items, setItems] = useState<Array<{ name: string; price: string }>>(defaultItems);

  const foilDef = useMemo(() => FOILS.find((f) => f.id === foil) ?? FOILS[0], [foil]);
  const tuning = useMemo<MaterialTuning>(() => ({ roughness: 0.14, metalness: 1, clearcoat: 0.6, iridescence: 0.2 }), []);
  const lighting = useMemo<LightingSettings>(() => defaultLighting(), []);
  const motion = useMemo<MotionSettings>(() => ({ ...DEFAULTS.motion }), []);
  const camera = { lens: 46, projection: 'perspective' as const, preset: 'front' as const, guide: guide as any };
  const base = useMemo(() => `ticket-${mode}-${foil}`, [mode, foil]);

  const apiRef = useRef<any>(null);

  const handleReady = useCallback((api: any) => {
    apiRef.current = api;
  }, []);

  // Rebuild when content changes.
  const contentKey = useMemo(
    () => `${mode}|${eventName}|${date}|${seat}|${row}|${vendor}|${total}|${foil}|${JSON.stringify(items)}`,
    [mode, eventName, date, seat, row, vendor, total, foil, items],
  );
  const prevKey = useRef(contentKey);
  useEffect(() => {
    if (prevKey.current !== contentKey) {
      prevKey.current = contentKey;
      setSceneKey((k) => k + 1);
    }
  }, [contentKey]);

  /* ── Sharing ────────────────────────────────────────────────────── */
  const remixState: RemixState = {
    v: 1,
    t: 'ticket',
    text: eventName,
    preset: mode,
    color: foilDef.color,
    params: { date, seat, row, vendor, total, foil, items: JSON.stringify(items) },
  };

  const remixLink = useMemo(() => remixUrl(remixState), [remixState]);

  const onSurpriseMe = useCallback(() => {
    const randomMode = Math.random() > 0.5 ? 'ticket' : 'receipt';
    const randomFoil = FOILS[Math.floor(Math.random() * FOILS.length)];
    setMode(randomMode);
    setFoil(randomFoil.id);
    setEventName(['NIHCAS LIVE 2027', 'PEAHEN NIGHT', 'OS 9 RELEASE', 'VINYL DROP'][Math.floor(Math.random() * 4)]);
    setDate('2027-0' + Math.floor(Math.random() * 9) + '-' + Math.floor(Math.random() * 28 + 1));
    setSeat(String(Math.floor(Math.random() * 90 + 10)));
    setRow(['VIP', 'GA', 'BALCONY'][Math.floor(Math.random() * 3)]);
    setSceneKey((k) => k + 1);
  }, []);

  /* ── Exports ────────────────────────────────────────────────────── */
  const handleImportImage = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setDroppedImage(reader.result as string);
      setSceneKey((k) => k + 1);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleExport = useCallback(
    async (format: 'PNG' | 'MP4' | 'GLB') => {
      const api = apiRef.current;
      if (!api) {
        toast('The stage is still waking up. Try again in a second.', 'info');
        return;
      }
      try {
        if (format === 'PNG') {
          const blob = await api.exportPng({ peahenBadge });
          downloadBlob(blob, `${base}_4k.png`);
          toast('4K PNG downloaded.', 'success');
        } else if (format === 'MP4') {
          const blob = await api.exportMp4({ peahenBadge });
          downloadBlob(blob, `${base}_tilt.mp4`);
          toast('60fps Tilt MP4 downloaded.', 'success');
        } else {
          const buffer = await api.exportGlb();
          downloadBlob(new Blob([buffer], { type: 'model/gltf-binary' }), `${base}.glb`);
          toast('GLB downloaded.', 'success');
        }
      } catch {
        toast('Export did not finish. Try again.', 'error');
      }
    },
    [apiRef, base, peahenBadge],
  );

  const addItem = useCallback(() => {
    setItems([...items, { name: 'New Item', price: '$0' }]);
  }, [items]);

  const removeItem = useCallback((index: number) => {
    setItems(items.filter((_, i) => i !== index));
  }, [items]);

  return (
    <PageShell className="page--tool">
      <Container>
        <nav className="crumb" aria-label="Breadcrumb">
          <Link to="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>3D Holo Ticket &amp; Receipt</span>
        </nav>

        <header className="subhero tool-hero">
          <div>
            <span className="eyebrow">TOOL 17 · 3D HOLO TICKET &amp; RECEIPT</span>
            <h1 className="subhero__title">Pick a format. <span className="hl-yellow">Stamp it in foil.</span></h1>
            <p className="subhero__copy">
              Toggle between a holographic concert/VIP ticket (perforated notched edges, metallic foil stamp, event name,
              date, seat, row) and a curled 3D thermal indie receipt (itemized "Today's Vibe / Shipped List", barcode,
              total). Iridescent specular shimmer as you orbit. Export PNG, MP4, or .GLB.
            </p>
          </div>
          <Sticker tone="yellow" rotate={3} className="tool-hero__sticker">
            HOLO FOIL
          </Sticker>
        </header>

        <div className="tool-playground">
          <OSWindow
            title="ticket.stage"
            titleMeta="WEBGL2 · IRIDESCENT FOIL"
            tone="mint"
            noPadding
            className="tool-stage"
          >
            <div className="stage-wrap">
              <SharedStage
                sceneKey={sceneKey}
                build={(ctx) => {
                  const receiptArt = {
                    vendor,
                    items,
                    total,
                  };
                  const ticketArt = { eventName, date, seat, row };
                  const group = buildTicket({
                    art: (mode === 'ticket' ? ticketArt : receiptArt) as TicketArt,
                    geometry: { mode, foilColor: foilDef.color },
                  });
                  group.traverse((object) => {
                    if (object instanceof THREE.Mesh) {
                      ctx.add(object);
                    }
                  });
                  return group;
                }}
                materialId={foil}
                tuning={tuning}
                lighting={lighting}
                motion={motion}
                camera={camera}
                guide={guide as any}
                baseName={base}
                spinMode="pendulum"
                initialRotation={[0.12, -0.26, 0]}
                onReady={handleReady}
              />
              <StageShareBar
                api={apiRef.current}
                baseName={base}
                guide={guide}
                onSetGuide={(value) => setGuide(value as any)}
                peahenBadge={peahenBadge}
                onSetPeahenBadge={setPeahenBadge}
                canExport={true}
                onExport={handleExport}
                remixState={remixState}
                onSurpriseMe={onSurpriseMe}
              />
            </div>
          </OSWindow>

          <OSWindow title="ticket-controls.app" titleMeta="FORMAT · FOIL · PRINT" tone="pink" className="tool-controls">
            <div className="panel-section">
              <h3 className="panel-section__title">
                <span>FORMAT</span>
                <small>HOLO TICKET OR THERMAL RECEIPT</small>
              </h3>
              <Segmented
                options={[
                  { value: 'ticket', label: 'HOLO TICKET' },
                  { value: 'receipt', label: 'THERMAL RECEIPT' },
                ]}
                value={mode}
                onChange={setMode}
                ariaLabel="Ticket format"
              />
              <div className="chip-row" role="group" aria-label="Foil colors">
                {FOILS.map((f) => {
                  const active = foil === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={cn('chip', active && 'is-active')}
                      aria-pressed={active}
                      onClick={() => setFoil(f.id)}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <p className="panel-note">{foilDef.label}</p>
            </div>

            {mode === 'ticket' && (
              <div className="panel-section">
                <h3 className="panel-section__title">
                  <span>TICKET</span>
                  <small>EVENT · DATE · SEAT · ROW</small>
                </h3>
                <FieldShell label="EVENT NAME">
                  <input className="input input--mono" value={eventName} onChange={(e) => setEventName(e.target.value)} />
                </FieldShell>
                <FieldShell label="DATE">
                  <input className="input input--mono" value={date} onChange={(e) => setDate(e.target.value)} />
                </FieldShell>
                <FieldShell label="ROW">
                  <input className="input input--mono" value={row} onChange={(e) => setRow(e.target.value)} />
                </FieldShell>
                <FieldShell label="SEAT">
                  <input className="input input--mono" value={seat} onChange={(e) => setSeat(e.target.value)} />
                </FieldShell>
              </div>
            )}

            {mode === 'receipt' && (
              <>
                <div className="panel-section">
                  <h3 className="panel-section__title">
                    <span>RECEIPT</span>
                    <small>VENDOR · ITEMS · TOTAL</small>
                  </h3>
                  <FieldShell label="VENDOR">
                    <input className="input input--mono" value={vendor} onChange={(e) => setVendor(e.target.value)} />
                  </FieldShell>
                  <div className="panel-section__item-list">
                    {items.map((item, i) => (
                      <div key={i} className="item-row" style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                        <div style={{ flex: 1 }}>
                          <FieldShell label={`ITEM ${i + 1}`}>
                            <input className="input input--mono" value={item.name} onChange={(e) => {
                              const next = [...items];
                              next[i] = { ...next[i], name: e.target.value };
                              setItems(next);
                            }} />
                          </FieldShell>
                        </div>
                        <div style={{ width: 120 }}>
                          <FieldShell label="PRICE">
                            <input className="input input--mono" value={item.price} onChange={(e) => {
                              const next = [...items];
                              next[i] = { ...next[i], price: e.target.value };
                              setItems(next);
                            }} />
                          </FieldShell>
                        </div>
                        <button type="button" className="btn btn--ghost" onClick={() => removeItem(i)}>
                          REMOVE
                        </button>
                      </div>
                    ))}
                    <button type="button" className="btn btn--mint" onClick={addItem} style={{ marginTop: 8 }}>
                      ADD ITEM
                    </button>
                  </div>
                </div>
                <div className="panel-section">
                  <h3 className="panel-section__title">
                    <span>TOTAL</span>
                    <small>PRINTED AT BOTTOM</small>
                  </h3>
                  <FieldShell label="TOTAL">
                    <input className="input input--mono" value={total} onChange={(e) => setTotal(e.target.value)} />
                  </FieldShell>
                </div>
              </>
            )}

            <div className="panel-section panel-section--actions">
              <Toggle
                checked={peahenBadge}
                onChange={setPeahenBadge}
                label="Peahen corner badge"
                description="Tiny crisp pixel-peahen on exports."
              />
              <ViralControls
                api={apiRef.current}
                baseName={base}
                guide={guide}
                onSetGuide={(value) => setGuide(value as any)}
                peahenBadge={peahenBadge}
                onSetPeahenBadge={setPeahenBadge}
                canExport={true}
                onExport={handleExport}
                remixUrl={remixLink}
                onSurpriseMe={onSurpriseMe}
                mode={simpleMode}
                onSetMode={setSimpleMode}
              />
            </div>
          </OSWindow>
        </div>

        {remix && (
          <div className="remix-banner">
            <span className="remix-banner__dot" aria-hidden="true">★</span>
            <strong>Remixing a NIHCAS look —</strong> edit anything and export yours.{' '}
            <button type="button" className="remix-banner__clear" onClick={() => {
              setSearchParams((prev) => {
                prev.delete('remix');
                return prev;
              }, { replace: true });
            }}>
              Close
            </button>
          </div>
        )}
        <GlobalDropOverlay onDrop={handleImportImage} />
      </Container>
    </PageShell>
  );
}
