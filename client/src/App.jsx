import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, homeFor, landingFor, useAuth } from '@/auth';
import { I18nProvider, useI18n } from '@/i18n';
import { ThemeProvider } from '@/theme';
import AppNavbar from '@/components/AppNavbar';
import Brand from '@/components/Brand';
import FollowUpPrompt from '@/components/FollowUpPrompt';
import PageBoundary from '@/components/PageBoundary';
import ServerWakeNotice from '@/components/ServerWakeNotice';
import TabBar, { hasTabBar } from '@/components/TabBar';
import { Spinner } from '@/components/shared';
import { Toaster } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';
// The guide is in the main file, not loaded on demand, so public/sw.js keeps it for use without internet.
import GuidePage from '@/pages/GuidePage';
import HomePage from '@/pages/HomePage';
import ScamCheckPage from '@/pages/ScamCheckPage';

const RagChatbot = lazy(() => import('@/components/RagChatbot'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const AbroadPage = lazy(() => import('@/pages/AbroadPage'));
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const DebtPage = lazy(() => import('@/pages/DebtPage'));
const DirectoryPage = lazy(() => import('@/pages/DirectoryPage'));
const EvidencePage = lazy(() => import('@/pages/EvidencePage'));
const ForensicsPage = lazy(() => import('@/pages/ForensicsPage'));
const JourneyPage = lazy(() => import('@/pages/JourneyPage'));
const MethodPage = lazy(() => import('@/pages/MethodPage'));
const AboutPage = lazy(() => import('@/pages/InfoPages').then(module => ({ default: module.AboutPage })));
const TermsPage = lazy(() => import('@/pages/InfoPages').then(module => ({ default: module.TermsPage })));
const PathwaysPage = lazy(() => import('@/pages/PathwaysPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const RiskPage = lazy(() => import('@/pages/RiskPage'));
const ComplaintsPage = lazy(() => import('@/pages/ComplaintsPage'));
const SharingPage = lazy(() => import('@/pages/SharingPage'));
const AskPage = lazy(() => import('@/pages/AskPage'));

// Pages that need an account. Without one they lead to the login page, which returns here afterwards.
const PROTECTED = ['/forensics', '/evidence', '/abroad', '/pathways', '/journey', '/risk', '/complaints', '/complaints/:tracking', '/sharing', '/ask', '/profile', '/admin'];

// The browser tab and search results name the public pages; everything else carries the app's name alone.
const TITLES = { '/scam-check': 'scam.title', '/directory': 'dir.title', '/guide': 'guide.title', '/debt': 'debt.title', '/method': 'method.title', '/login': 'login.signIn' };

function usePageTitle() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  useEffect(() => {
    const key = TITLES[pathname];
    document.title = `${key ? `${t(key)} · ` : ''}সত্যি কিনা · ShottiKina`;
  }, [pathname, t]);
}

function ToLogin() {
  const { pathname, search } = useLocation();
  return <Navigate to="/login" replace state={{ from: pathname + search }} />;
}

const footerLink = 'inline-flex min-h-8 items-center text-sm text-muted-foreground transition-colors hover:text-foreground';

function FooterColumn({ title, children }) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

// Brand and links in columns, the helpline on its own, the disclaimer and copyright in a bottom row.
function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="print:hidden mt-6 border-t border-border bg-card/50">
      <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:px-8 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-12">
        <div className="col-span-2 max-w-xs sm:col-span-1">
          <Brand tone="light" />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('footer.tagline')}</p>
        </div>
        <FooterColumn title={t('footer.tools')}>
          <li><Link className={footerLink} to="/scam-check">{t('nav.scam')}</Link></li>
          <li><Link className={footerLink} to="/directory">{t('nav.directory')}</Link></li>
          <li><Link className={footerLink} to="/guide">{t('nav.guide')}</Link></li>
          <li><Link className={footerLink} to="/debt">{t('debt.title')}</Link></li>
        </FooterColumn>
        <FooterColumn title={t('footer.project')}>
          <li><Link className={footerLink} to="/about">{t('footer.about')}</Link></li>
          <li><Link className={footerLink} to="/method">{t('method.title')}</Link></li>
          <li><Link className={footerLink} to="/terms">{t('footer.terms')}</Link></li>
          <li><a className={footerLink} href="https://github.com/urmee111/shottikina" target="_blank" rel="noreferrer">GitHub</a></li>
        </FooterColumn>
        <div className="col-span-2 sm:col-span-1">
          <h2 className="mb-2 text-sm font-semibold">{t('footer.help')}</h2>
          <a href="tel:16135" className="font-heading text-2xl font-bold text-primary underline-offset-4 hover:underline">16135</a>
          <p className="mt-1 text-sm text-muted-foreground">{t('footer.helpline')}</p>
        </div>
      </div>
      {/* Room below for the phone tab bar and the chat button. */}
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 pt-4 pb-[calc(6rem+var(--tabbar,0px))] text-xs text-muted-foreground sm:px-8 md:flex-row md:justify-between md:gap-8 lg:px-12">
          <p className="max-w-3xl">{t('footer.disclaimer')}</p>
          <p className="shrink-0">© 2026 সত্যি কিনা · ShottiKina</p>
        </div>
      </div>
    </footer>
  );
}

function Page({ children }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const tabs = hasTabBar(user);
  return (
    // --tabbar is the height the phone tab bar covers; the footer and the chat button stay above it.
    <div className={cn('min-h-svh bg-background print:min-h-0', tabs && 'max-sm:[--tabbar:4rem]')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2">
        {t('skip')}
      </a>
      <AppNavbar />
      {/* Keyed by user so a role switch remounts pages with correctly scoped data. */}
      <main id="main" className="mx-auto max-w-[1320px] px-4 pt-7 pb-10 sm:px-8 sm:pt-9 lg:px-12" key={user?.id}>
        <Suspense fallback={<div className="flex min-h-svh justify-center py-16"><Spinner className="size-6" /></div>}>
          {user?.role === 'worker' && <PageBoundary fallback={null}><FollowUpPrompt /></PageBoundary>}
          <PageBoundary>{children}</PageBoundary>
        </Suspense>
      </main>
      <SiteFooter />
      {/* The assistant answers from the person's own records, so it needs an account. */}
      {user && <div className="print:hidden"><PageBoundary fallback={null}><Suspense><RagChatbot key={`chat-${user.id}`} /></Suspense></PageBoundary></div>}
      {tabs && <TabBar user={user} />}
    </div>
  );
}

function PublicShell() {
  const { pathname } = useLocation();
  if (pathname === '/login') return <PageBoundary><Suspense fallback={<div className="flex min-h-svh items-center justify-center"><Spinner className="size-6" /></div>}><LoginPage /></Suspense></PageBoundary>;
  return (
    <Page>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/scam-check" element={<ScamCheckPage />} />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/debt" element={<DebtPage />} />
        <Route path="/method" element={<MethodPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/terms" element={<TermsPage />} />
        {PROTECTED.map(path => <Route key={path} path={path} element={<ToLogin />} />)}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Page>
  );
}

function Shell() {
  const { user } = useAuth();
  const location = useLocation();
  usePageTitle();
  if (!user) return <PublicShell />;

  const home = homeFor(user.role);
  const canUseJourney = ['worker', 'admin'].includes(user.role);
  const canViewRisk = ['worker', 'admin', 'agency'].includes(user.role);
  const canShare = ['worker', 'nominee'].includes(user.role);
  const canViewCases = ['worker', 'caseworker', 'admin'].includes(user.role);
  const fallback = <Navigate to={home} replace />;
  return (
    <Page>
      <Routes>
        <Route path="/forensics" element={user.role === 'worker' ? <ForensicsPage /> : fallback} />
        <Route path="/evidence" element={user.role === 'worker' ? <EvidencePage /> : fallback} />
        <Route path="/abroad" element={user.role === 'worker' ? <AbroadPage /> : fallback} />
        <Route path="/pathways" element={<PathwaysPage />} />
        <Route path="/journey" element={canUseJourney ? <JourneyPage /> : fallback} />
        <Route path="/risk" element={canViewRisk ? <RiskPage /> : fallback} />
        <Route path="/complaints" element={canViewCases ? <ComplaintsPage /> : fallback} />
        <Route path="/complaints/:tracking" element={canViewCases ? <ComplaintsPage /> : fallback} />
        <Route path="/sharing" element={canShare ? <SharingPage /> : fallback} />
        <Route path="/ask" element={canViewCases ? <AskPage /> : fallback} />
        <Route path="/scam-check" element={<ScamCheckPage />} />
        <Route path="/directory" element={<DirectoryPage />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/debt" element={<DebtPage />} />
        <Route path="/method" element={<MethodPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/admin" element={user.role === 'admin' ? <AdminPage /> : fallback} />
        <Route path="/login" element={<Navigate to={landingFor(user.role, location)} replace />} />
        <Route path="*" element={fallback} />
      </Routes>
    </Page>
  );
}

export default function App() {
  return (
    <ThemeProvider>
    <I18nProvider>
      {/* The router wraps auth so login and logout can reset the URL. */}
      <BrowserRouter>
        <ServerWakeNotice />
        <AuthProvider>
          <Shell />
          <Toaster position="bottom-left" richColors closeButton visibleToasts={2} mobileOffset={{ bottom: 80 }} />
        </AuthProvider>
      </BrowserRouter>
    </I18nProvider>
    </ThemeProvider>
  );
}
