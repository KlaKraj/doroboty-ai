import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import posthog from "posthog-js";
import { currentPerson, initialState, transition, type Action, type State } from "./model";
import { parseState, readState, saveState, type StoragePort } from "./storage";
function browserStorage(): StoragePort | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
// Product analytics for successful prototype actions. Only ids, enums and counts are sent, never
// free text (notes, answers, profile fields).
function trackAction(before: State, action: Action) {
  if (!posthog.__loaded) return;
  switch (action.type) {
    case "profile":
      posthog.capture("candidate_profile_updated");
      break;
    case "toggle_saved": {
      const candidateId = before.activePersonId;
      const wasSaved = before.saved.some(
        (x) => x.candidateId === candidateId && x.jobId === action.jobId,
      );
      posthog.capture(wasSaved ? "job_unsaved" : "job_saved", { job_id: action.jobId });
      break;
    }
    case "draft":
      posthog.capture("application_draft_saved", { job_id: action.jobId });
      break;
    case "submit":
      posthog.capture("application_submitted", { job_id: action.jobId });
      break;
    case "withdraw":
      posthog.capture("application_withdrawn", { application_id: action.applicationId });
      break;
    case "stage":
      posthog.capture("application_stage_changed", {
        application_id: action.applicationId,
        stage: action.stage,
      });
      break;
    case "invite":
      posthog.capture("candidates_invited", { candidate_count: action.applicationIds.length });
      break;
    case "publish":
      posthog.capture("job_published", { job_id: action.job.id });
      break;
    case "company":
      posthog.capture("company_profile_updated");
      break;
  }
}
// Structured PostHog log line for rejected actions. Only action types and error names are sent,
// never messages, input or profile data.
function logPrototypeWarning(message: string, attributes: Record<string, string>) {
  if (!posthog.__loaded) return;
  posthog.logger.warn(message, attributes);
}
function useStore() {
  const [loaded] = useState(() => readState(browserStorage()));
  const [state, setState] = useState(loaded.state);
  const [issue, setIssue] = useState(loaded.issue);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(loaded.blocked);
  const latest = useRef(state);
  function commit(next: State, replace = false) {
    latest.current = next;
    setState(next);
    setError("");
    if (blocked && !replace) return;
    try {
      saveState(browserStorage(), next);
      setIssue("");
      if (replace) setBlocked(false);
    } catch (e) {
      setIssue((e as Error).message);
    }
  }
  function run(action: Action) {
    try {
      const before = latest.current;
      commit(transition(before, action));
      trackAction(before, action);
      return true;
    } catch (e) {
      logPrototypeWarning("prototype action rejected", {
        action_type: action.type,
        error_name: e instanceof Error ? e.name : "unknown",
      });
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Sprawdź poprawność i długość wprowadzonych danych.",
      );
      return false;
    }
  }
  function importState(raw: string) {
    try {
      const next = parseState(raw);
      commit(next, true);
      return true;
    } catch (e) {
      logPrototypeWarning("prototype state import failed", {
        error_name: e instanceof Error ? e.name : "unknown",
      });
      setError((e as Error).message);
      return false;
    }
  }
  useEffect(() => {
    document.documentElement.classList.remove("dark");
  }, []);
  // Keep PostHog identity in step with the active prototype person (picked, restored from storage,
  // or cleared). Only the stable person id is the distinct id; no free-text profile fields are sent.
  const identifiedId = useRef<string | null>(null);
  const person = currentPerson(state);
  const personId = person?.id ?? null;
  const personRole = person?.role;
  const personCompanyId = person?.companyId;
  useEffect(() => {
    if (!posthog.__loaded) return;
    if (identifiedId.current === personId) return;
    // Leaving an identified session (logout or switching person) starts clean.
    if (identifiedId.current !== null) posthog.reset();
    identifiedId.current = personId;
    if (personId !== null) {
      posthog.identify(personId, { role: personRole, company_id: personCompanyId });
    }
  }, [personId, personRole, personCompanyId]);
  return {
    state,
    issue,
    error,
    blocked,
    original: loaded.original,
    run,
    importState,
    clearError: () => setError(""),
    reset: () => commit(initialState(), true),
  };
}
type Store = ReturnType<typeof useStore>;
const Context = createContext<Store | null>(null);
export function PrototypeProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function usePrototype() {
  const store = useContext(Context);
  if (!store) throw new Error("PrototypeProvider is required");
  return store;
}
