import PageProgress from "./components/PageProgress";
import IconDefinitions from "./components/IconDefinitions";
import SiteHeader from "./components/SiteHeader";
import Hero from "./components/Hero";
import Manifesto from "./components/Manifesto";
import {
  BusinessModel,
  Ventures,
  Articles,
} from "./components/CompanySections";
import Company from "./components/Company";
import Contact from "./components/Contact";
import SiteFooter from "./components/SiteFooter";
import MotionToggle from "./components/MotionToggle";
import Dialogs from "./components/Dialogs";
import { useLayoutEffect } from "react";
import { initializeSite } from "./runtime/site.js";

export default function App() {
  useLayoutEffect(() => {
    const cleanup = initializeSite();
    // Setup changes the page height, so a followed link has to be aligned again.
    // Reloads and back/forward keep the position the browser restores.
    const [entry] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    if (location.hash && (scrollY < 1 || entry?.type === "navigate")) {
      let id = location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* Ignore malformed URL escapes. */
      }
      const target = document.getElementById(id);
      target?.scrollIntoView({ behavior: "instant", block: "start" });
    }
    return cleanup;
  }, []);
  return (
    <>
      <PageProgress />
      <IconDefinitions />
      <SiteHeader />
      <main id="main">
        <Hero />
        <Manifesto />
        <BusinessModel />
        <Ventures />
        <Articles />
        <Company />
        <Contact />
      </main>
      <SiteFooter />
      <MotionToggle />
      <Dialogs />
    </>
  );
}
