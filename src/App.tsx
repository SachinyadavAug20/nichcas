import { useEffect, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MenuBar } from './components/chrome/MenuBar';
import { Toaster } from './components/chrome/Toaster';
import { CommandPalette } from './components/share/CommandPalette';
import { MinimizedDock } from './components/share/MinimizedDock';
import { ScrollToTop } from './lib/hooks';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary';
import { usePreferences } from './store/usePreferences';
import { seedCustomPresets, seedExports, seedProjects } from './lib/db';

import { HomePage } from './pages/Home';
import { FeaturesPage } from './pages/marketing/Features';
import { PricingPage } from './pages/marketing/Pricing';
import { ComparePage } from './pages/marketing/Compare';
import { UseCasePage } from './pages/marketing/UseCases';
import { ChangelogPage } from './pages/marketing/Changelog';
import { AboutPage } from './pages/marketing/About';
import { LoginPage, SignupPage, MagicLinkPage, AuthCallbackPage } from './pages/auth/AuthPages';
import OnboardingPage from './pages/OnboardingPage';
import StudioPage from './pages/studio/StudioPage';
import StudioNewPage from './pages/studio/StudioNewPage';
import { ToolsPage } from './pages/tools/ToolsPage';
import { ShaderLabPage } from './pages/tools/ShaderLabPage';
import { DitherLabPage } from './pages/tools/DitherLabPage';
import { MockupStagePage } from './pages/tools/MockupStagePage';
import { KineticTypePage } from './pages/tools/KineticTypePage';
import { PixelForgePage } from './pages/tools/PixelForgePage';
import { TextureLabPage } from './pages/tools/TextureLabPage';
import { PaletteLabPage } from './pages/tools/PaletteLabPage';
import { Text3DPage } from './pages/tools/Text3DPage';
import { HoloCardPage } from './pages/tools/HoloCardPage';
import { Doodle3DPage } from './pages/tools/Doodle3DPage';
import { Coin3DPage } from './pages/tools/Coin3DPage';
import { Vinyl3DPage } from './pages/tools/Vinyl3DPage';
import { Charm3DPage } from './pages/tools/Charm3DPage';
import { Cassette3DPage } from './pages/tools/Cassette3DPage';
import { Capsule3DPage } from './pages/tools/Capsule3DPage';
import { Ticket3DPage } from './pages/tools/Ticket3DPage';
import { Polaroid3DPage } from './pages/tools/Polaroid3DPage';
import { Can3DPage } from './pages/tools/Can3DPage';
import { Qr3DPage } from './pages/tools/Qr3DPage';
import DesktopPage from './pages/tools/DesktopPage';
import { ShowcasePage, ShowcaseDetailPage, CreatorPage } from './pages/community/ShowcasePages';
import PresetsPage from './pages/community/PresetsPage';
import SubmitPage from './pages/community/SubmitPage';
import { ProjectsPage, ExportsPage, SavedPresetsPage } from './pages/account/ProjectsPages';
import { SettingsPage, BillingPage, CheckoutSuccessPage } from './pages/account/SettingsPages';
import { DocsPage, SvgGuidePage } from './pages/docs/DocsPages';
import { BrandPage } from './pages/docs/BrandPage';
import { PrivacyPage, TermsPage } from './pages/docs/LegalPages';
import { NotFoundPage, ServerErrorPage } from './pages/errors/ErrorPages';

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
