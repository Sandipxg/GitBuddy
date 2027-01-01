import { lazy, Suspense } from "react";
import { AnimatePresence, motion } from "motion/react";
import AppShell from "./components/AppShell";
import AuthGate from "./components/AuthGate";
import LazyPageErrorBoundary from "./components/LazyPageErrorBoundary";
import SignInRoute from "./pages/SignInRoute";
import Landing from "./pages/Landing";
import { SiteFooter, SiteNav } from "./components/SiteChrome";
import Skeleton from "./components/Skeleton";
import { useRoute } from "./lib/router";

// Pages loaded only when the user navigates to them (code splitting).
// Landing and SignInRoute are kept static because they are entry points.
const LeaderboardPage = lazy(() => import("./pages/Leaderboard"));
const DocsPage        = lazy(() => import("./pages/Docs"));
const Home            = lazy(() => import("./pages/Home"));
const MyProfile       = lazy(() => import("./pages/MyProfile"));
const CardView        = lazy(() => import("./pages/CardView"));
const Dashboard       = lazy(() => import("./pages/Dashboard"));
const ComparisonView  = lazy(() => import("./pages/ComparisonView"));
const NotFound        = lazy(() => import("./pages/NotFound"));
const RepoBuddy       = lazy(() => import("./pages/RepoBuddy"));
const Programs        = lazy(() => import("./pages/Programs"));
const Contributions   = lazy(() => import("./pages/Contributions"));
const RepoCompare     = lazy(() => import("./pages/RepoCompare"));
const WrapPage        = lazy(() => import("./pages/Wrap"));

/** Shown while a lazy page chunk is downloading. */
function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-label="Loading page">
      <Skeleton height="2rem" width="40%" />
      <Skeleton height="1rem" width="70%" />
      <Skeleton height="1rem" width="55%" />
      <Skeleton height="12rem" />
    </div>
  );
}

function LeaderboardLoader({ current = "leaderboard" }: { current?: "leaderboard" | "docs" }) {
  return (
    <div className="lp lb-page">
      <SiteNav current={current} />
      <main id="main" className="lp-container lb lb-page__loading">
        <PageLoader />
      </main>
      <SiteFooter />
    </div>
  );
}

export default function App() {
  const route = useRoute();

  if (route.name === "landing") return <Landing />;
  if (route.name === "signin") return <SignInRoute />;
  if (route.name === "docs") return (
    <LazyPageErrorBoundary>
      <Suspense fallback={<LeaderboardLoader current="docs" />}>
        <DocsPage />
      </Suspense>
    </LazyPageErrorBoundary>
  );
  if (route.name === "leaderboard") return (
    <LazyPageErrorBoundary>
      <Suspense fallback={<LeaderboardLoader />}>
        <LeaderboardPage />
      </Suspense>
    </LazyPageErrorBoundary>
  );

  return (
    <AuthGate>
      <AppShell route={route}>
        <AnimatePresence mode="wait">
          <motion.div
            key={route.name}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <LazyPageErrorBoundary key={route.name}>
              <Suspense fallback={<PageLoader />}>
                {route.name === "home" && <Home />}
                {route.name === "me" && <MyProfile />}
                {route.name === "card" && <CardView username={route.username} />}
                {route.name === "analyze" && <Dashboard username={route.username} />}
                {route.name === "compare" && <ComparisonView first={route.first} second={route.second} />}
                {route.name === "repo" && <RepoBuddy owner={route.owner} repo={route.repo} />}
                {route.name === "repoCompare" && <RepoCompare first={route.first} second={route.second} />}
                {route.name === "contributions" && <Contributions username={route.username} />}
                {route.name === "wrap" && <WrapPage username={route.username} year={route.year} />}
                {route.name === "programs" && <Programs id={route.id} org={route.org} />}
                {route.name === "not_found" && <NotFound />}
              </Suspense>
            </LazyPageErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </AuthGate>
  );
}
