import { AnimatePresence, motion } from "framer-motion";
import AppHeader from "./components/AppHeader";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import ComparisonView from "./pages/ComparisonView";
import NotFound from "./pages/NotFound";
import RepoBuddy from "./pages/RepoBuddy";
import Programs from "./pages/Programs";
import Contributions from "./pages/Contributions";
import RepoCompare from "./pages/RepoCompare";
import { useRoute } from "./lib/router";

export default function App() {
  const route = useRoute();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppHeader route={route} />
      <main id="main">
        <AnimatePresence mode="wait">
          <motion.div
            key={route.name}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {route.name === "home" && <Home />}
            {route.name === "analyze" && <Dashboard username={route.username} />}
            {route.name === "compare" && <ComparisonView first={route.first} second={route.second} />}
            {route.name === "repo" && <RepoBuddy owner={route.owner} repo={route.repo} />}
            {route.name === "repoCompare" && <RepoCompare first={route.first} second={route.second} />}
            {route.name === "contributions" && <Contributions username={route.username} />}
            {route.name === "programs" && <Programs id={route.id} org={route.org} />}
            {route.name === "not_found" && <NotFound />}
          </motion.div>
        </AnimatePresence>
      </main>
    </>
  );
}
