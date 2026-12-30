import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, PartyPopper, Send, ShieldCheck } from 'lucide-react';
import { PageShell, Container } from '../../components/chrome/PageShell';
import { OSWindow } from '../../components/ui/OSWindow';
import { Pill } from '../../components/ui/Pill';
import { Sticker } from '../../components/ui/Sticker';
import { Dropzone } from '../../components/studio/Dropzone';
import { PosterArt } from '../../components/showcase/PosterArt';
import { presetPoster } from '../../components/showcase/PresetCard';
import { usePageTitle } from '../../lib/hooks';
import { useSession } from '../../store/useSession';
import { toast } from '../../store/useToast';
import { PRESETS, PRESET_MAP } from '../../lib/presets';
import { SHOWCASE_TAGS, type ShowcaseTag } from '../../lib/showcase';
import { dbGetAll, dbPut, type SubmissionRecord } from '../../lib/db';
import { svgToDataUrl } from '../../lib/svg';
import { cn, timeAgo, uid } from '../../lib/utils';

const GUIDELINES = [
  'One hero object per piece. The 3D viewport should do the talking.',
  'Your own artwork, or a remix of a showcase piece. Remixes are welcome here.',
  'Keep it kind. Review is done by a human (in this demo, a very patient one).',
];

const TAG_OPTIONS: ShowcaseTag[] = SHOWCASE_TAGS.filter((tag): tag is ShowcaseTag => tag !== 'ALL');

export default function SubmitPage() {
  usePageTitle('Submit to showcase');
  const sessionHandle = useSession((state) => state.handle);

  const [title, setTitle] = useState('');
  const [handle, setHandle] = useState(sessionHandle ?? '');
  const [presetId, setPresetId] = useState('bubblegum-chrome');
  const [tag, setTag] = useState<ShowcaseTag>('CHROME');
  const [notes, setNotes] = useState('');
  const [artwork, setArtwork] = useState<{ svg: string; name: string } | null>(null);
  const [errors, setErrors] = useState<{ title?: string; handle?: string }>({});
  const [submitted, setSubmitted] = useState<SubmissionRecord | null>(null);
  const [recent, setRecent] = useState<SubmissionRecord[]>([]);

  const refresh = async () => {
    try {
      const rows = await dbGetAll<SubmissionRecord>('submissions');
      setRecent(rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 4));
    } catch {
      setRecent([]);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const preset = PRESET_MAP[presetId] ?? PRESETS[0];
  const preview = presetPoster(preset);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanHandle = handle.trim().replace(/^@/, '').toLowerCase();
    const nextErrors: { title?: string; handle?: string } = {};
    if (cleanTitle.length < 3) nextErrors.title = 'Give the piece a title of at least 3 characters.';
    if (!/^[a-z0-9][a-z0-9._-]{2,21}$/.test(cleanHandle)) {
      nextErrors.handle = 'Handles are 3–22 lowercase letters, numbers, dots, dashes, or underscores.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const record: SubmissionRecord = {
      id: uid('sub'),
      title: cleanTitle,
      handle: cleanHandle,
      presetId,
      createdAt: Date.now(),
      status: 'in-review',
    };
    try {
      await dbPut('submissions', record);
    } catch {
      toast('Could not save the submission on this device. It is still queued in this tab.', 'error');
    }
    setSubmitted(record);
    toast('Submission saved. Demo review is now “in progress”.', 'success');
    void refresh();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setSubmitted(null);
    setTitle('');
    setNotes('');
    setArtwork(null);
    setErrors({});
  };

  return (
    <PageShell className="page--submit">
      <Container>
        <header className="subhero submit-hero">
          <div>
            <span className="eyebrow">COMMUNITY / SUBMIT</span>
            <h1 className="subhero__title">
              Put it on the <span className="hl-yellow">wall</span>.
            </h1>
            <p className="subhero__copy">
              Share a piece you made in the studio. Submissions are saved to this device as a demo review queue — no server,
              no upload, no waiting room.
            </p>
          </div>
          <Sticker tone="mint" rotate={4} className="submit-hero__sticker">
            DEMO REVIEW QUEUE
          </Sticker>
        </header>

        <div className="submit-layout">
          <OSWindow
            title={submitted ? 'submission-received.app' : 'submit-work.app'}
            titleMeta={submitted ? 'IN REVIEW · DEMO' : 'ONE PIECE · 2 MINUTES'}
            tone={submitted ? 'mint' : 'pink'}
            className="submit-form-window"
          >
            {submitted ? (
              <div className="submit-done" role="status">
                <div className="submit-done__badge" aria-hidden="true">
                  <PartyPopper size={34} />
                </div>
                <h2 className="display display--md">You’re in the queue.</h2>
                <p className="submit-done__copy">
                  <strong>{submitted.title}</strong> by <strong>@{submitted.handle}</strong> was saved locally with the{' '}
                  <strong>{getPresetName(submitted.presetId)}</strong> look. In this demo, review status stays “in review” —
                  the live showcase uses its curated set of pieces.
                </p>
                <div className="submit-done__meta">
                  <Pill tone="yellow">{submitted.id.toUpperCase()}</Pill>
                  <Pill tone="lilac">
                    <Clock size={11} aria-hidden="true" /> IN REVIEW
                  </Pill>
                  <Pill tone="cream">SAVED ON THIS DEVICE</Pill>
                </div>
                <div className="submit-done__actions">
                  <button type="button" className="btn btn--primary" onClick={resetForm}>
                    SUBMIT ANOTHER
                  </button>
                  <Link to="/showcase" className="btn btn--ghost">
                    VIEW SHOWCASE <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                  <Link to="/studio/new" className="btn btn--ghost">
                    BACK TO STUDIO
                  </Link>
                </div>
              </div>
            ) : (
              <form className="submit-form" onSubmit={submit} noValidate>
                <div className={cn('field', errors.title && 'has-error')}>
                  <label className="field__label" htmlFor="submit-title">
                    Piece title
                  </label>
                  <input
                    id="submit-title"
                    className="input"
                    value={title}
                    maxLength={48}
                    placeholder="e.g. Gummy Bolt at Midnight"
                    aria-invalid={Boolean(errors.title)}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                    }}
                  />
                  {errors.title ? (
                    <p className="field__error" role="alert">
                      {errors.title}
                    </p>
                  ) : (
                    <p className="field__hint">Short and memorable beats long and descriptive.</p>
                  )}
                </div>

                <div className={cn('field', errors.handle && 'has-error')}>
                  <label className="field__label" htmlFor="submit-handle">
                    Creator handle
                  </label>
                  <div className="input-group">
                    <span className="input-group__prefix" aria-hidden="true">
                      @
                    </span>
                    <input
                      id="submit-handle"
                      className="input input--mono input-group__input"
                      value={handle}
                      maxLength={22}
                      placeholder="your.handle"
                      spellCheck={false}
                      aria-invalid={Boolean(errors.handle)}
                      onChange={(event) => {
                        setHandle(event.target.value.toLowerCase().replace(/\s+/g, ''));
                        if (errors.handle) setErrors((prev) => ({ ...prev, handle: undefined }));
                      }}
                    />
                  </div>
                  {errors.handle ? (
                    <p className="field__error" role="alert">
                      {errors.handle}
                    </p>
                  ) : (
                    <p className="field__hint">
                      {sessionHandle ? `Prefilled from your account (@${sessionHandle}).` : 'Shown as the credit on the piece.'}
                    </p>
                  )}
                </div>

                <div className="submit-form__row">
                  <div className="field">
                    <label className="field__label" htmlFor="submit-preset">
                      Look used
                    </label>
                    <select
                      id="submit-preset"
                      className="select"
                      value={presetId}
                      onChange={(event) => setPresetId(event.target.value)}
                    >
                      {PRESETS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.category}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="submit-tag">
                      Main tag
                    </label>
                    <select id="submit-tag" className="select" value={tag} onChange={(event) => setTag(event.target.value as ShowcaseTag)}>
                      {TAG_OPTIONS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label className="field__label" htmlFor="submit-notes">
                    Maker notes <span className="field__optional">(optional)</span>
                  </label>
                  <textarea
                    id="submit-notes"
                    className="textarea"
                    rows={3}
                    maxLength={280}
                    placeholder="What was the brief? What did you tweak to make it sing?"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                  <p className="field__hint">Notes are not stored in this demo — include the story in your title if it matters.</p>
                </div>

                <div className="field">
                  <span className="field__label">Artwork preview (optional)</span>
                  {artwork ? (
                    <div className="submit-artwork">
                      <span className="submit-artwork__thumb">
                        <img src={svgToDataUrl(artwork.svg)} alt={`Preview of ${artwork.name}`} />
                      </span>
                      <span className="submit-artwork__meta">
                        <strong>{artwork.name}</strong>
                        <small>Held in this tab only — the demo submission stores the look and title.</small>
                        <button type="button" className="mini-link" onClick={() => setArtwork(null)}>
                          REMOVE
                        </button>
                      </span>
                    </div>
                  ) : (
                    <Dropzone onAccept={setArtwork} label="Drop the SVG you want to submit">
                      <span className="dropzone__compact">Drop the SVG you used (optional) · stays in this tab</span>
                    </Dropzone>
                  )}
                </div>

                <div className="submit-form__foot">
                  <span className="field__hint">
                    <ShieldCheck size={13} aria-hidden="true" /> Saved to your browser’s local database.
                  </span>
                  <button type="submit" className="btn btn--primary btn--lg">
                    <Send size={15} aria-hidden="true" /> SEND TO SHOWCASE
                  </button>
                </div>
              </form>
            )}
          </OSWindow>

          <aside className="submit-side">
            <OSWindow title="the-look.preview" titleMeta={preset.name.toUpperCase()} tone="lilac" noPadding>
              <PosterArt {...preview} showSticker={false} className="submit-poster" />
              <div className="submit-preview-meta">
                <div>
                  <strong>{preset.name}</strong>
                  <span>{preset.category.toUpperCase()} · {tag}</span>
                </div>
                <span className="pill pill--pink">SELECTED LOOK</span>
              </div>
            </OSWindow>

            <OSWindow title="review-notes.txt" titleMeta="WHAT GETS FEATURED" tone="cream">
              <ul className="review-list">
                {GUIDELINES.map((line, index) => (
                  <li key={line}>
                    <span className="review-list__n">{index + 1}</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="note-box note-box--lilac">
                <Check size={15} aria-hidden="true" />
                <span>Demo note: submissions are stored locally and always read “in review”. No real moderation happens.</span>
              </div>
            </OSWindow>

            {recent.length > 0 && (
              <OSWindow title="my-submissions.log" titleMeta={`${recent.length} ON THIS DEVICE`} tone="yellow">
                <ul className="submission-log">
                  {recent.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          @{item.handle} · {getPresetName(item.presetId)} · {timeAgo(item.createdAt)}
                        </small>
                      </div>
                      <Pill tone="yellow">IN REVIEW</Pill>
                    </li>
                  ))}
                </ul>
              </OSWindow>
            )}
          </aside>
        </div>
      </Container>
    </PageShell>
  );
}

function getPresetName(id: string): string {
  return PRESET_MAP[id]?.name ?? 'Custom look';
}
