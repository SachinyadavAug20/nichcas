import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, AtSign, Box, Check, Film, Image as ImageIcon, PartyPopper } from 'lucide-react';
import { PageShell, Container } from '../components/chrome/PageShell';
import { OSWindow } from '../components/ui/OSWindow';
import { Sticker } from '../components/ui/Sticker';
import { Pill } from '../components/ui/Pill';
import { PosterArt } from '../components/showcase/PosterArt';
import { usePageTitle } from '../lib/hooks';
import { useSession } from '../store/useSession';
import { usePreferences } from '../store/usePreferences';
import { useStudio } from '../store/useStudio';
import { toast } from '../store/useToast';
import { getPreset } from '../lib/presets';
import { cn } from '../lib/utils';
import type { PresetDef } from '../lib/studioTypes';

const STEPS = [
  { n: '01', label: 'Handle', hint: 'How people find you' },
  { n: '02', label: 'Starter look', hint: 'The finish you open with' },
  { n: '03', label: 'Export format', hint: 'Your default download' },
];

const LOOK_IDS = ['bubblegum-chrome', 'brushed-gold', 'acid-slime', 'obsidian-noir', 'optical-glass', 'hologram-foil'];

const FORMATS: Array<{
  id: 'GLB' | 'PNG' | 'MP4';
  label: string;
  ext: string;
  icon: typeof Box;
  copy: string;
  tone: 'mint' | 'pink' | 'yellow';
}> = [
  {
    id: 'GLB',
    label: '3D Model',
    ext: '.glb',
    icon: Box,
    copy: 'Game-ready glTF binary for Three.js, Blender, or model-viewer. Compressed when it helps.',
    tone: 'mint',
  },
  {
    id: 'PNG',
    label: '4K Still',
    ext: '.png',
    icon: ImageIcon,
    copy: '3840 × 3840 hero frame with alpha. Perfect for decks, stickers, and product pages.',
    tone: 'pink',
  },
  {
    id: 'MP4',
    label: 'Motion Loop',
    ext: '.mp4',
    icon: Film,
    copy: '1080 × 1080, 60fps seamless loop, encoded on-device with WebCodecs.',
    tone: 'yellow',
  },
];

function posterFor(preset: PresetDef) {
  const word = preset.name.split(' ')[0].toUpperCase();
  return {
    kind: 'word' as const,
    label: word.length > 9 ? word.slice(0, 8) : word,
    sub: preset.name.toUpperCase(),
    theme: preset.seed,
  };
}

export default function OnboardingPage() {
  usePageTitle('Set up your studio');
  const navigate = useNavigate();
  const sessionHandle = useSession((state) => state.handle);
  const defaultFormat = usePreferences((state) => state.defaultFormat);

  const [step, setStep] = useState(0);
  const [handle, setHandleValue] = useState(sessionHandle ?? '');
  const [error, setError] = useState<string | null>(null);
  const [presetId, setPresetId] = useState('bubblegum-chrome');
  const [format, setFormat] = useState<'GLB' | 'PNG' | 'MP4'>(
    defaultFormat === 'PNG' || defaultFormat === 'MP4' ? defaultFormat : 'GLB',
  );

  const looks = useMemo(() => LOOK_IDS.map((id) => getPreset(id)), []);
  const preset = getPreset(presetId);
  const cleanHandle = handle.trim().replace(/^@/, '').toLowerCase();

  const validateHandle = (value: string): string | null => {
    if (value.length < 3) return 'Handles need at least 3 characters.';
    if (value.length > 22) return 'Keep it to 22 characters or fewer.';
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(value)) return 'Use lowercase letters, numbers, dots, dashes, or underscores.';
    return null;
  };

  const next = () => {
    if (step === 0) {
      const problem = validateHandle(cleanHandle);
      if (problem) {
        setError(problem);
        return;
      }
      setError(null);
      useSession.getState().setHandle(cleanHandle);
    }
    if (step < STEPS.length - 1) {
      setStep((value) => value + 1);
      return;
    }
    // Finish
    useSession.getState().setHandle(cleanHandle);
    usePreferences.getState().setDefaultFormat(format);
    useStudio.getState().applyPreset(presetId);
    try {
      localStorage.setItem('nihcas_onboarded', '1');
    } catch {
      // ignore storage failures — onboarding can simply show again next time
    }
    toast(`Welcome, @${cleanHandle}. Your studio is ready.`, 'success');
    navigate(`/studio?preset=${presetId}&panel=materials`, { replace: true });
  };

  const back = () => {
    if (step === 0) {
      navigate('/signup');
      return;
    }
    setStep((value) => value - 1);
  };

  return (
    <PageShell className="page--onboarding">
      <Container>
        <div className="onboard">
          <aside className="onboard__side">
            <span className="eyebrow">SETUP / 3 QUICK STEPS</span>
            <h1 className="onboard__title display display--lg">
              Let’s set up
              <br />
              your <span className="hl-yellow">studio</span>.
            </h1>
            <p className="onboard__lead">Three choices, thirty seconds, zero emails. You can change all of this later in Settings.</p>

            <ol className="stepper" aria-label="Onboarding progress">
              {STEPS.map((item, index) => {
                const state = index < step ? 'done' : index === step ? 'current' : 'todo';
                return (
                  <li key={item.n} className={cn('stepper__item', `is-${state}`)} aria-current={state === 'current' ? 'step' : undefined}>
                    <span className="stepper__n">{state === 'done' ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : item.n}</span>
                    <span className="stepper__text">
                      <strong>{item.label}</strong>
                      <small>{item.hint}</small>
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="onboard__peek">
              <OSWindow title={`${preset.name.toLowerCase().replace(/\s+/g, '-')}.look`} titleMeta="LIVE PREVIEW" tone="lilac" noPadding controls={false}>
                <PosterArt {...posterFor(preset)} showSticker={false} className="onboard__poster" />
              </OSWindow>
              <Sticker tone="mint" rotate={4} className="onboard__sticker">
                STARTS IN THE STUDIO
              </Sticker>
            </div>
          </aside>

          <section className="onboard__panel" aria-label="Onboarding form">
            <OSWindow
              title={step === 0 ? 'pick-a-handle.app' : step === 1 ? 'pick-a-look.app' : 'pick-a-format.app'}
              titleMeta={`STEP ${step + 1} OF ${STEPS.length}`}
              tone={step === 0 ? 'mint' : step === 1 ? 'pink' : 'yellow'}
              className="onboard__window"
              footer={
                <>
                  <span className="modal__footer-note">
                    {step === 0
                      ? 'Your handle is only stored on this device.'
                      : step === 1
                        ? 'You can switch looks any time in the Finish panel.'
                        : 'Change the default later in Settings → Preferences.'}
                  </span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={back}>
                    <ArrowLeft size={14} aria-hidden="true" /> {step === 0 ? 'BACK' : 'PREVIOUS'}
                  </button>
                  <button type="button" className="btn btn--primary" onClick={next}>
                    {step === STEPS.length - 1 ? (
                      <>
                        <PartyPopper size={15} aria-hidden="true" /> OPEN THE STUDIO
                      </>
                    ) : (
                      <>
                        CONTINUE <ArrowRight size={15} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </>
              }
            >
              {step === 0 && (
                <div className="onboard__step">
                  <h2 className="onboard__step-title display display--md">What should we call you?</h2>
                  <p className="onboard__step-copy">
                    This is the <code>@handle</code> on your showcase remixes and shared looks.
                  </p>
                  <div className={cn('field', error && 'has-error')}>
                    <label className="field__label" htmlFor="onboard-handle">
                      Handle
                    </label>
                    <div className="input-group">
                      <AtSign size={15} aria-hidden="true" className="input-group__icon" />
                      <input
                        id="onboard-handle"
                        className="input input--mono input-group__input"
                        value={handle}
                        placeholder="pixel.pusher"
                        maxLength={26}
                        autoComplete="username"
                        spellCheck={false}
                        autoFocus
                        aria-invalid={Boolean(error)}
                        onChange={(event) => {
                          setHandleValue(event.target.value.toLowerCase().replace(/\s+/g, ''));
                          setError(null);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') next();
                        }}
                      />
                    </div>
                    {error ? (
                      <p className="field__error" role="alert">
                        {error}
                      </p>
                    ) : (
                      <p className="field__hint">Lowercase letters, numbers, dots, dashes, and underscores.</p>
                    )}
                  </div>
                  <div className="onboard__preview-url">
                    <span>YOUR PROFILE</span>
                    <code>nihcas.app/u/{cleanHandle || 'your-handle'}</code>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="onboard__step">
                  <h2 className="onboard__step-title display display--md">Pick your opening look</h2>
                  <p className="onboard__step-copy">
                    Not locked in — it is just the finish waiting for you when the studio opens. All 32 looks stay available.
                  </p>
                  <div className="onboard__looks" role="radiogroup" aria-label="Starter look">
                    {looks.map((look) => {
                      const selected = look.id === presetId;
                      return (
                        <button
                          key={look.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={cn('onboard-look', selected && 'is-active')}
                          onClick={() => setPresetId(look.id)}
                        >
                          <span className="onboard-look__art">
                            <PosterArt {...posterFor(look)} showSticker={false} />
                            {selected && (
                              <span className="onboard-look__check" aria-hidden="true">
                                <Check size={14} strokeWidth={3.4} />
                              </span>
                            )}
                          </span>
                          <span className="onboard-look__name">{look.name}</span>
                          <span className="onboard-look__cat">{look.category}</span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="panel-note">
                    Selected: <strong>{preset.name}</strong> — {preset.description}
                  </p>
                </div>
              )}

              {step === 2 && (
                <div className="onboard__step">
                  <h2 className="onboard__step-title display display--md">What do you make most?</h2>
                  <p className="onboard__step-copy">
                    We will preselect this format in the export sheet. All three stay one click away, every time.
                  </p>
                  <div className="onboard__formats" role="radiogroup" aria-label="Default export format">
                    {FORMATS.map((item) => {
                      const selected = item.id === format;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={cn('format-card', selected && 'is-active')}
                          onClick={() => setFormat(item.id)}
                        >
                          <span className={cn('format-card__icon', `tone-${item.tone}`)} aria-hidden="true">
                            <item.icon size={22} />
                          </span>
                          <span className="format-card__text">
                            <strong>
                              {item.label} <small>{item.ext}</small>
                            </strong>
                            <span>{item.copy}</span>
                          </span>
                          <span className="format-card__radio" aria-hidden="true">
                            {selected && <Check size={13} strokeWidth={3.4} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="onboard__summary">
                    <span className="field__label">READY WHEN YOU ARE</span>
                    <div className="onboard__summary-row">
                      <Pill tone="lilac">@{cleanHandle || 'your-handle'}</Pill>
                      <Pill tone="pink">{preset.name}</Pill>
                      <Pill tone="yellow">DEFAULT .{format.toLowerCase()}</Pill>
                      <Pill tone="mint">1 FREE EXPORT</Pill>
                    </div>
                  </div>
                </div>
              )}
            </OSWindow>
          </section>
        </div>
      </Container>
    </PageShell>
  );
}
