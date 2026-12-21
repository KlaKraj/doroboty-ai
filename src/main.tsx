import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./features/prototype/app";
import posthog from "posthog-js";
import { PostHogErrorBoundary, PostHogProvider } from "@posthog/react";
import "./app/globals.css";

// Read the token without a fallback: when it is missing, leave PostHog uninitialized.
const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
    defaults: "2026-08-30",
    // Routes live in the URL hash (HashRouter), so a pathname-only history check would miss every
    // view change. Capture a pageview whenever the path or the hash changes.
    capture_pageview: { path: true, hash: true },
    // Session replay (enabled in the PostHog project settings) masks every typed value. Elements
    // marked `ph-no-capture` (inputs, profiles, CVs, application records, candidate cards and name
    // lists) are left out of autocapture and replaced by a placeholder in recordings.
    session_recording: { maskAllInputs: true, blockClass: "ph-no-capture" },
    // Only lines sent through posthog.logger are exported; console output is not captured.
    logs: {
      serviceName: "doroboty-ai-web",
      environment: import.meta.env.MODE,
    },
  });
  posthog.logger.info("app started", { mode: import.meta.env.MODE });
} else if (import.meta.env.DEV) {
  console.error(
    "VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}

const app = <App />;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {posthogToken ? (
      <PostHogProvider client={posthog}>
        <PostHogErrorBoundary>{app}</PostHogErrorBoundary>
      </PostHogProvider>
    ) : (
      app
    )}
  </StrictMode>,
);
