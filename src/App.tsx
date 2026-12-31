import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MenuBar } from './components/chrome/MenuBar';
import { Toaster } from './components/chrome/Toaster';
import { CommandPalette } from './components/share/CommandPalette';
import { MinimizedDock } from './components/share/MinimizedDock';
import { ScrollToTop } from './lib/hooks';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary';
import { usePreferences } from './store/usePreferences';
import { seedCustomPresets, seedExports, seedProjects } from './lib/db';

const HomePage = lazy(() => import('./pages/Home').then((m) => ({ default: m.HomePage })));
const FeaturesPage = lazy(() => import('./pages/marketing/Features').then((m) => ({ default: m.FeaturesPage })));
const PricingPage = lazy(() => import('./pages/marketing/Pricing').then((m) => ({ default: m.PricingPage })));
const ComparePage = lazy(() => import('./pages/marketing/Compare').then((m) => ({ default: m.ComparePage })));
const UseCasePage = lazy(() => import('./pages/marketing/UseCases').then((m) => ({ default: m.UseCasePage })));
const ChangelogPage = lazy(() => import('./pages/marketing/Changelog').then((m) => ({ default: m.ChangelogPage })));
const AboutPage = lazy(() => import('./pages/marketing/About').then((m) => ({ default: m.AboutPage })));
const LoginPage = lazy(() => import('./pages/auth/AuthPages').then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => import('./pages/auth/AuthPages').then((m) => ({ default: m.SignupPage })));
const MagicLinkPage = lazy(() => import('./pages/auth/AuthPages').then((m) => ({ default: m.MagicLinkPage })));
const AuthCallbackPage = lazy(() => import('./pages/auth/AuthPages').then((m) => ({ default: m.AuthCallbackPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const StudioPage = lazy(() => import('./pages/studio/StudioPage'));
const StudioNewPage = lazy(() => import('./pages/studio/StudioNewPage'));
const ToolsPage = lazy(() => import('./pages/tools/ToolsPage').then((m) => ({ default: m.ToolsPage })));
const ShaderLabPage = lazy(() => import('./pages/tools/ShaderLabPage').then((m) => ({ default: m.ShaderLabPage })));
const DitherLabPage = lazy(() => import('./pages/tools/DitherLabPage').then((m) => ({ default: m.DitherLabPage })));
const MockupStagePage = lazy(() => import('./pages/tools/MockupStagePage').then((m) => ({ default: m.MockupStagePage })));
const KineticTypePage = lazy(() => import('./pages/tools/KineticTypePage').then((m) => ({ default: m.KineticTypePage })));
const PixelForgePage = lazy(() => import('./pages/tools/PixelForgePage').then((m) => ({ default: m.PixelForgePage })));
const TextureLabPage = lazy(() => import('./pages/tools/TextureLabPage').then((m) => ({ default: m.TextureLabPage })));
const PaletteLabPage = lazy(() => import('./pages/tools/PaletteLabPage').then((m) => ({ default: m.PaletteLabPage })));
const Text3DPage = lazy(() => import('./pages/tools/Text3DPage').then((m) => ({ default: m.Text3DPage })));
const HoloCardPage = lazy(() => import('./pages/tools/HoloCardPage').then((m) => ({ default: m.HoloCardPage })));
const Doodle3DPage = lazy(() => import('./pages/tools/Doodle3DPage').then((m) => ({ default: m.Doodle3DPage })));
const Coin3DPage = lazy(() => import('./pages/tools/Coin3DPage').then((m) => ({ default: m.Coin3DPage })));
const Vinyl3DPage = lazy(() => import('./pages/tools/Vinyl3DPage').then((m) => ({ default: m.Vinyl3DPage })));
const Charm3DPage = lazy(() => import('./pages/tools/Charm3DPage').then((m) => ({ default: m.Charm3DPage })));
const Cassette3DPage = lazy(() => import('./pages/tools/Cassette3DPage').then((m) => ({ default: m.Cassette3DPage })));
const Capsule3DPage = lazy(() => import('./pages/tools/Capsule3DPage').then((m) => ({ default: m.Capsule3DPage })));
const Ticket3DPage = lazy(() => import('./pages/tools/Ticket3DPage').then((m) => ({ default: m.Ticket3DPage })));
const Polaroid3DPage = lazy(() => import('./pages/tools/Polaroid3DPage').then((m) => ({ default: m.Polaroid3DPage })));
const Can3DPage = lazy(() => import('./pages/tools/Can3DPage').then((m) => ({ default: m.Can3DPage })));
const Qr3DPage = lazy(() => import('./pages/tools/Qr3DPage').then((m) => ({ default: m.Qr3DPage })));
const DesktopPage = lazy(() => import('./pages/tools/DesktopPage'));
const ShowcasePage = lazy(() => import('./pages/community/ShowcasePages').then((m) => ({ default: m.ShowcasePage })));
const ShowcaseDetailPage = lazy(() => import('./pages/community/ShowcasePages').then((m) => ({ default: m.ShowcaseDetailPage })));
const CreatorPage = lazy(() => import('./pages/community/ShowcasePages').then((m) => ({ default: m.CreatorPage })));
const PresetsPage = lazy(() => import('./pages/community/PresetsPage'));
const SubmitPage = lazy(() => import('./pages/community/SubmitPage'));
const ProjectsPage = lazy(() => import('./pages/account/ProjectsPages').then((m) => ({ default: m.ProjectsPage })));
const ExportsPage = lazy(() => import('./pages/account/ProjectsPages').then((m) => ({ default: m.ExportsPage })));
const SavedPresetsPage = lazy(() => import('./pages/account/ProjectsPages').then((m) => ({ default: m.SavedPresetsPage })));
const SettingsPage = lazy(() => import('./pages/account/SettingsPages').then((m) => ({ default: m.SettingsPage })));
const BillingPage = lazy(() => import('./pages/account/SettingsPages').then((m) => ({ default: m.BillingPage })));
const CheckoutSuccessPage = lazy(() => import('./pages/account/SettingsPages').then((m) => ({ default: m.CheckoutSuccessPage })));
const DocsPage = lazy(() => import('./pages/docs/DocsPages').then((m) => ({ default: m.DocsPage })));
const SvgGuidePage = lazy(() => import('./pages/docs/DocsPages').then((m) => ({ default: m.SvgGuidePage })));
const BrandPage = lazy(() => import('./pages/docs/BrandPage').then((m) => ({ default: m.BrandPage })));
const PrivacyPage = lazy(() => import('./pages/docs/LegalPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('./pages/docs/LegalPages').then((m) => ({ default: m.TermsPage })));
const NotFoundPage = lazy(() => import('./pages/errors/ErrorPages').then((m) => ({ default: m.NotFoundPage })));
const ServerErrorPage = lazy(() => import('./pages/errors/ErrorPages').then((m) => ({ default: m.ServerErrorPage })));

function RouteLoading({ label = 'Loading workspace' }: { label?: string }) {
  return (
    <div className="route-loading" role="status" aria-live="polite" aria-label={label}>
      <div className="route-loading__window">
        <div className="route-loading__bar">
          <span className="route-loading__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="route-loading__title">nihcas.app</span>
          <span className="route-loading__meta">OS 9 · LOCAL</span>
        </div>
        <div className="route-loading__body">
          <span className="route-loading__spinner" aria-hidden="true" />
          <span className="route-loading__label">{label}…</span>
          <span className="route-loading__track" aria-hidden="true">
            <i />
          </span>
        </div>
      </div>
    </div>
  );
}

function ToolBoundary({ name, children }: { name: string; children: ReactNode }) {
  return <AppErrorBoundary scope={name}>{children}</AppErrorBoundary>;
}

function SeedLocalLibrary() {
  useEffect(() => {
    void (async () => {
      try {
        await seedProjects();
        await seedExports();
        await seedCustomPresets();
      } catch {
        // IndexedDB can be unavailable (private mode / blocked storage). The app still works in-memory.
      }
    })();
  }, []);
  return null;
}

function PixelCursorSync() {
  const pixelCursor = usePreferences((state) => state.pixelCursor);
  useEffect(() => {
    document.body.classList.toggle('pixel-cursor', pixelCursor);
    return () => {
      document.body.classList.remove('pixel-cursor');
    };
  }, [pixelCursor]);
  return null;
}

export function App() {
  const location = useLocation();
  const isStudio = location.pathname === '/studio';
  const navigate = useNavigate();
  const [commandOpen, setCommandOpen] = useState(false);

  // Global ⌘K / Ctrl+K quick tool launcher.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const openRandomTool = () => {
    const tools = [
      '/tools/svg-to-3d',
      '/tools/shader-lab',
      '/tools/dither-lab',
      '/tools/mockup-stage',
      '/tools/kinetic-type',
      '/tools/pixel-forge',
      '/tools/texture-lab',
      '/tools/palette-lab',
      '/tools/3d-text',
      '/tools/holo-card',
      '/tools/doodle-3d',
      '/tools/3d-coin',
      '/tools/3d-disc',
      '/tools/3d-charm',
      '/tools/3d-cassette',
      '/tools/3d-capsule',
      '/tools/3d-ticket',
      '/tools/3d-polaroid',
      '/tools/3d-can',
      '/tools/3d-qr',
    ];
    const pick = tools[Math.floor(Math.random() * tools.length)];
    setCommandOpen(false);
    navigate(pick);
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <ScrollToTop />
      <SeedLocalLibrary />
      <PixelCursorSync />
      <MenuBar />
      <div className={isStudio ? 'app-body app-body--studio' : 'app-body'}>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/use-cases/brand-designers" element={<UseCasePage slug="brand-designers" />} />
          <Route path="/use-cases/web-developers" element={<UseCasePage slug="web-developers" />} />
          <Route path="/use-cases/motion-reels" element={<UseCasePage slug="motion-reels" />} />
          <Route path="/changelog" element={<ChangelogPage />} />
          <Route path="/about" element={<AboutPage />} />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/magic-link" element={<MagicLinkPage />} />
          <Route path="/auth/magic-link" element={<MagicLinkPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route path="/studio/new" element={<StudioNewPage />} />
          <Route path="/studio" element={<ToolBoundary name="SVG to 3D Studio"><StudioPage /></ToolBoundary>} />

          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/tools/svg-to-3d" element={<ToolBoundary name="SVG to 3D"><StudioPage /></ToolBoundary>} />
          <Route path="/tools/shader-lab" element={<ToolBoundary name="Shader Lab"><ShaderLabPage /></ToolBoundary>} />
          <Route path="/tools/dither-lab" element={<ToolBoundary name="Dither Lab"><DitherLabPage /></ToolBoundary>} />
          <Route path="/tools/mockup-stage" element={<ToolBoundary name="Mockup Stage"><MockupStagePage /></ToolBoundary>} />
          <Route path="/tools/kinetic-type" element={<ToolBoundary name="Kinetic Type"><KineticTypePage /></ToolBoundary>} />
          <Route path="/tools/pixel-forge" element={<ToolBoundary name="Pixel Forge"><PixelForgePage /></ToolBoundary>} />
          <Route path="/tools/texture-lab" element={<ToolBoundary name="Texture Lab"><TextureLabPage /></ToolBoundary>} />
          <Route path="/tools/palette-lab" element={<ToolBoundary name="Palette Lab"><PaletteLabPage /></ToolBoundary>} />
          <Route path="/tools/3d-text" element={<ToolBoundary name="3D Balloon Text"><Text3DPage /></ToolBoundary>} />
          <Route path="/tools/holo-card" element={<ToolBoundary name="3D Holo Card"><HoloCardPage /></ToolBoundary>} />
          <Route path="/tools/doodle-3d" element={<ToolBoundary name="Doodle to 3D"><Doodle3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-coin" element={<ToolBoundary name="3D Spinning Coin"><Coin3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-disc" element={<ToolBoundary name="3D Vinyl and CD"><Vinyl3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-charm" element={<ToolBoundary name="3D Puffy Keychain"><Charm3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-cassette" element={<ToolBoundary name="3D Cassette"><Cassette3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-capsule" element={<ToolBoundary name="3D Snowglobe"><Capsule3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-ticket" element={<ToolBoundary name="3D Holo Ticket"><Ticket3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-polaroid" element={<ToolBoundary name="3D Polaroid Stack"><Polaroid3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-can" element={<ToolBoundary name="3D Soda Can"><Can3DPage /></ToolBoundary>} />
          <Route path="/tools/3d-qr" element={<ToolBoundary name="3D QR Sculpture"><Qr3DPage /></ToolBoundary>} />
          <Route path="/desktop" element={<DesktopPage />} />

          <Route path="/showcase" element={<ShowcasePage />} />
          <Route path="/showcase/:slug" element={<ShowcaseDetailPage />} />
          <Route path="/presets" element={<PresetsPage />} />
          <Route path="/submit" element={<SubmitPage />} />
          <Route path="/u/:handle" element={<CreatorPage />} />

          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/exports" element={<ExportsPage />} />
          <Route path="/projects/presets" element={<SavedPresetsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/billing" element={<BillingPage />} />
          <Route path="/checkout/success" element={<CheckoutSuccessPage />} />

          <Route path="/docs" element={<DocsPage />} />
          <Route path="/docs/svg-guide" element={<SvgGuidePage />} />
          <Route path="/brand" element={<BrandPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/500" element={<ServerErrorPage />} />
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </div>
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onRandomTool={openRandomTool}
      />
      <MinimizedDock />
      <Toaster />
    </>
  );
}
