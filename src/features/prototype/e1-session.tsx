import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { BackLink } from "@/components/back-link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSelect } from "@/components/ui/form-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DIFFICULTY_LABELS,
  E1_GROUPS,
  E1_ORDERS,
  E1_PICKS,
  e1Csv,
  e1Data,
  e1Status,
  orderLabel,
  splitQuote,
  type E1Candidate,
  type E1Event,
  type E1Pick,
  type E1Session,
  type E1SetResult,
  type E1Version,
} from "./e1";
import { MatchScore } from "./match-score";
import { EvidenceMark } from "./shortlist";
import { downloadText } from "./settings";
import { Notice } from "./shell";
import { Field } from "./workspace";

type Phase = "setup" | "task" | "between" | "end";

export function E1SessionPage() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [session, setSession] = useState<E1Session | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // The session lives only in this tab: ask before a reload or close discards it.
  useEffect(() => {
    if (phase === "setup") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, [phase, session?.sets.length]);

  if (phase === "setup" || !session)
    return (
      <E1Setup
        headingRef={heading}
        onStart={(next) => {
          setSession(next);
          setPhase("task");
        }}
      />
    );

  const step = session.sets.length as 0 | 1;
  if (phase === "task") {
    const [role, version] = E1_ORDERS[session.order][step];
    return (
      <E1Task
        key={step}
        headingRef={heading}
        step={(step + 1) as 1 | 2}
        role={role}
        version={version}
        onDone={(result) => {
          setSession({ ...session, sets: [...session.sets, result] });
          setPhase(step === 0 ? "between" : "end");
        }}
      />
    );
  }
  if (phase === "between")
    return (
      <section className="e1">
        <div className="record-sheet e1-between">
          <h1 ref={heading} tabIndex={-1}>
            Pierwszy zestaw jest gotowy
          </h1>
          <p>Teraz drugie ogłoszenie, inna rola, to samo zadanie.</p>
          <Button onClick={() => setPhase("task")}>Przejdź do drugiego zestawu</Button>
        </div>
      </section>
    );
  return (
    <E1End
      headingRef={heading}
      session={session}
      onRestart={() => {
        setSession(null);
        setPhase("setup");
      }}
    />
  );
}

function ModeratorBadge() {
  return <p className="e1-badge">Dla prowadzącego · uczestnik tego ekranu nie widzi</p>;
}

function E1Setup({
  headingRef,
  onStart,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  onStart: (session: E1Session) => void;
}) {
  const [participant, setParticipant] = useState("");
  const [order, setOrder] = useState("0");
  const [group, setGroup] = useState("");
  return (
    <section className="e1">
      <div className="record-breadcrumb">
        <BackLink to="/app/case">Wróć do materiałów</BackLink>
      </div>
      <ModeratorBadge />
      <div className="page-heading">
        <h1 ref={headingRef} tabIndex={-1}>
          Sesja E1: wybór osób do rozmowy
        </h1>
      </div>
      <p className="e1-lead">
        Sesja sprawdza, czy rekruter wybiera osoby trafniej i szybciej, gdy przy każdym kandydacie
        widzi, które kryteria roli są potwierdzone konkretnym przykładem. Uczestnik przechodzi dwa
        zestawy po 6 zanonimizowanych aplikacji z czerwca: jeden jako dzisiejszą listę, drugi jako
        listę z oznaczeniami.
      </p>
      <Notice>
        Oznaczenia przygotował jeden oznaczający (asystent AI) przed otwarciem klucza. Klucza z
        wynikami rekrutacji nie ma w aplikacji: trafienia liczysz po sesji. Zapis sesji jest tylko w
        tej karcie przeglądarki, więc nie odświeżaj strony do końca sesji.
      </Notice>
      <form
        className="record-sheet e1-setup"
        onSubmit={(event) => {
          event.preventDefault();
          onStart({
            participant: participant.trim() || "bez-kodu",
            group,
            order: Number(order),
            sets: [],
          });
        }}
      >
        <Field label="Kod uczestnika (bez imienia i nazwiska)">
          <Input
            value={participant}
            onChange={(e) => setParticipant(e.target.value)}
            placeholder="np. R01"
            autoComplete="off"
          />
        </Field>
        <div className="field">
          <span id="e1-order-label">Kolejność (rotuj 1 → 2 → 3 → 4 między uczestnikami)</span>
          <FormSelect
            ariaLabel="Kolejność zestawów"
            value={order}
            onValueChange={setOrder}
            options={E1_ORDERS.map((_, i) => ({ value: String(i), label: orderLabel(i) }))}
          />
        </div>
        <div className="field">
          <span>Typ firmy i doświadczenie uczestnika (do raportu w podgrupach)</span>
          <FormSelect
            ariaLabel="Typ firmy i doświadczenie uczestnika"
            value={group}
            onValueChange={setGroup}
            placeholder="Wybierz"
            options={E1_GROUPS.map((g) => ({ value: g, label: g }))}
          />
        </div>
        <div className="e1-script">
          <h2>Przeczytaj na głos</h2>
          <p>
            „Wyobraź sobie, że to Twoje ogłoszenie i masz dziś pół godziny na zgłoszenia. Wybierz 2
            osoby, które zaprosisz na rozmowę. Przy każdej zapisz jedno pytanie, które jej zadasz.
            Mów na głos, co bierzesz pod uwagę. Sprawdzamy ekran, nie Ciebie.”
          </p>
        </div>
        <div className="record-actions">
          <Button type="submit">Rozpocznij sesję</Button>
        </div>
      </form>
    </section>
  );
}

type Highlight = { where: "answer" | "profile"; quote: string };

function Marked({ text, quote }: { text: string; quote: string | null }) {
  const parts = splitQuote(text, quote);
  if (!parts) return <>{text}</>;
  return (
    <>
      {parts[0]}
      <mark className="e1-mark">{parts[1]}</mark>
      {parts[2]}
    </>
  );
}

function E1Task({
  headingRef,
  step,
  role,
  version,
  onDone,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  step: 1 | 2;
  role: keyof typeof e1Data.sets;
  version: E1Version;
  onDone: (result: E1SetResult) => void;
}) {
  const set = e1Data.sets[role];
  const started = useRef(0);
  const [picks, setPicks] = useState<E1Pick[]>([]);
  const [difficulty, setDifficulty] = useState(0);
  const [events, setEvents] = useState<E1Event[]>([]);
  const [highlight, setHighlight] = useState<Record<string, Highlight>>({});
  const [openProfile, setOpenProfile] = useState<Record<string, boolean>>({});

  useEffect(() => {
    started.current = Date.now();
  }, []);
  const elapsed = () => Date.now() - started.current;
  const log = (type: E1Event["type"], value: string) =>
    setEvents((list) => [...list, { ms: elapsed(), type, value }]);

  const full = picks.length >= E1_PICKS;
  const ready = picks.length === E1_PICKS && difficulty > 0;

  function toggle(candidate: E1Candidate, position: number, checked: boolean) {
    if (checked) {
      if (full || picks.some((p) => p.code === candidate.code)) return;
      setPicks([...picks, { code: candidate.code, position, ms: elapsed(), question: "" }]);
      log("wybor", candidate.code);
    } else {
      setPicks(picks.filter((p) => p.code !== candidate.code));
      log("odznacz", candidate.code);
    }
  }
  function show(candidate: E1Candidate, index: number, quote: string) {
    const where = candidate.profile.includes(quote) ? "profile" : "answer";
    setHighlight({ ...highlight, [candidate.code]: { where, quote } });
    if (where === "profile") setOpenProfile({ ...openProfile, [candidate.code]: true });
    log("pokaz", `${candidate.code}#${index + 1}`);
    requestAnimationFrame(() =>
      document
        .getElementById(`e1-${where}-${candidate.code}`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  function finish() {
    if (!ready) return;
    onDone({ step, role, version, picks, totalMs: elapsed(), difficulty, events });
  }

  return (
    <section className="e1">
      <p className="e1-badge">Zestaw {step} z 2</p>
      <div className="record-sheet e1-ad">
        <h1 ref={headingRef} tabIndex={-1}>
          {set.title}
        </h1>
        <dl>
          <dt>Zadanie</dt>
          <dd>{set.task}</dd>
          <dt>Wymagania</dt>
          <dd>{set.req}</dd>
          <dt>Warunki</dt>
          <dd>{set.note}</dd>
        </dl>
      </div>
      <p className="e1-lead">
        <strong>Zadanie:</strong> wybierz 2 osoby, które zaprosisz na rozmowę, i przy każdej zapisz
        jedno pytanie, które jej zadasz.
      </p>
      {version === "labels" && (
        <ul className="evidence-legend" aria-label="Legenda statusów">
          {(["example", "claim", "missing"] as const).map((status) => (
            <li key={status}>
              <EvidenceMark status={status} />
            </li>
          ))}
        </ul>
      )}
      <ol className="shortlist-list" aria-label="Zgłoszenia do tego ogłoszenia">
        {set.cands.map((c, index) => {
          const position = index + 1;
          const pick = picks.find((p) => p.code === c.code);
          const locked = full && !pick;
          const mark = highlight[c.code];
          return (
            <li
              key={c.code}
              className="record-sheet shortlist-card ph-no-capture"
              data-selected={!!pick}
            >
              <div className="shortlist-card-head">
                <div className="shortlist-pick">
                  <span>
                    <strong>Osoba {position}</strong>
                    <span className="record-caption">Aplikacja z czerwca</span>
                  </span>
                </div>
                <MatchScore score={c.score} />
              </div>
              <p id={`e1-answer-${c.code}`} className="e1-answer">
                <Marked text={c.answer} quote={mark?.where === "answer" ? mark.quote : null} />
              </p>
              <details
                className="evidence-quote e1-profile"
                open={!!openProfile[c.code]}
                onToggle={(e) => {
                  const open = (e.currentTarget as HTMLDetailsElement).open;
                  if (open !== !!openProfile[c.code])
                    setOpenProfile((o) => ({ ...o, [c.code]: open }));
                  if (open && !openProfile[c.code]) log("profil", c.code);
                }}
              >
                <summary>Profil i portfolio</summary>
                <div id={`e1-profile-${c.code}`}>
                  <p>
                    <Marked
                      text={c.profile}
                      quote={mark?.where === "profile" ? mark.quote : null}
                    />
                  </p>
                  <p>{c.portfolio}</p>
                </div>
              </details>
              {version === "labels" && (
                <div className="e1-labels">
                  <h2>Co stoi za wynikiem {c.score}%</h2>
                  <ul className="evidence-list" aria-label={`Kryteria: Osoba ${position}`}>
                    {c.crit.map((label, ci) => (
                      <li key={ci} className="evidence-row">
                        <div className="evidence-head">
                          <span className="evidence-requirement">{set.crit[ci]}</span>
                          <EvidenceMark status={e1Status(label.s)} />
                        </div>
                        {label.q ? (
                          <div className="e1-label-quote">
                            <blockquote>„{label.q}”</blockquote>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => show(c, ci, label.q)}
                            >
                              Pokaż w aplikacji
                            </Button>
                          </div>
                        ) : (
                          <p className="evidence-none">Aplikacja nie wspomina o tym kryterium.</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <label className="e1-pick">
                <Checkbox
                  checked={!!pick}
                  disabled={locked}
                  onCheckedChange={(value) => toggle(c, position, value)}
                  aria-describedby={locked ? "e1-full" : undefined}
                />
                Zapraszam na rozmowę: Osoba {position}
              </label>
              {pick && (
                <Field label={`Jedno pytanie, które zadam osobie ${position}`}>
                  <Textarea
                    value={pick.question}
                    onChange={(e) =>
                      setPicks(
                        picks.map((p) =>
                          p.code === c.code ? { ...p, question: e.target.value } : p,
                        ),
                      )
                    }
                  />
                </Field>
              )}
            </li>
          );
        })}
      </ol>
      <fieldset className="record-sheet e1-difficulty">
        <legend>Jak trudno było zdecydować, kogo zaprosić?</legend>
        <div className="e1-scale">
          {DIFFICULTY_LABELS.map((label, i) => (
            <label key={label}>
              <input
                type="radio"
                name={`e1-difficulty-${step}`}
                value={i + 1}
                checked={difficulty === i + 1}
                onChange={() => setDifficulty(i + 1)}
              />
              <span>
                {i + 1} · {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="shortlist-bar">
        <p aria-live="polite">
          Wybrano {picks.length} z {E1_PICKS}
          {full && (
            <span id="e1-full" className="record-caption">
              {" "}
              {difficulty
                ? "Odznacz kogoś, aby zmienić wybór."
                : "Zaznacz, jak trudno było zdecydować."}
            </span>
          )}
        </p>
        <Button disabled={!ready} onClick={finish}>
          {ready
            ? "Gotowe, zapraszam te osoby"
            : full
              ? "Gotowe (zaznacz trudność decyzji)"
              : `Gotowe (wybierz jeszcze ${E1_PICKS - picks.length})`}
        </Button>
      </div>
    </section>
  );
}

function E1End({
  headingRef,
  session,
  onRestart,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  session: E1Session;
  onRestart: () => void;
}) {
  const csv = e1Csv(session);
  const [copied, setCopied] = useState(false);
  function download() {
    downloadText(
      `E1-sesja-${session.participant.replace(/[^\p{L}\p{N}_-]/gu, "_")}.csv`,
      `\ufeff${csv}`,
      "text/csv;charset=utf-8",
    );
  }
  return (
    <section className="e1">
      <ModeratorBadge />
      <div className="page-heading">
        <h1 ref={headingRef} tabIndex={-1}>
          Sesja zakończona
        </h1>
      </div>
      <div className="record-sheet e1-end">
        <h2>Zadaj pytania po zadaniu</h2>
        <ul>
          <li>„Po czym poznałaś/poznałeś, od kogo zacząć?”</li>
          <li>„Czy czegoś zabrakło, żeby zdecydować?”</li>
          <li>„Co w drugim ekranie było niejasne?”</li>
        </ul>
        <h2>Zapis sesji</h2>
        <p className="record-caption">
          Wybory, pytania, czasy, trudność i zdarzenia, po jednym wierszu na wybraną osobę. Trafność
          policzysz po sesji z kluczem, którego nie ma w aplikacji. Zapisz plik jako
          E1-sesja-kod.csv obok prototypu E1.
        </p>
        <div className="record-actions">
          <Button onClick={download}>Pobierz zapis (CSV)</Button>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(csv).then(() => setCopied(true));
            }}
          >
            {copied ? "Skopiowano" : "Kopiuj zapis"}
          </Button>
          <Button variant="outline" onClick={onRestart}>
            Nowa sesja
          </Button>
        </div>
        <pre className="e1-csv" tabIndex={0} aria-label="Zapis sesji w formacie CSV">
          {csv}
        </pre>
      </div>
    </section>
  );
}
