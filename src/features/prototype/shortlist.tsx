import { useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ChevronDown, CircleCheck, CircleDashed, CircleMinus } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  currentPerson,
  shortlistStages,
  SHORTLIST_SIZE,
  stageLabels,
  type Application,
  type Stage,
} from "./model";
import { assessApplication, evidenceLabels, type Evidence, type EvidenceStatus } from "./evidence";
import { MatchScore } from "./match-score";
import { usePrototype } from "./store";
import { Empty, NotFound, Notice, PageTitle } from "./shell";

const statusIcons = {
  example: CircleCheck,
  claim: CircleDashed,
  missing: CircleMinus,
} satisfies Record<EvidenceStatus, unknown>;
const sourceLabels = { answer: "z odpowiedzi", cv: "z CV" } as const;
const INVITE_NOTE = "Wybór z listy z oznaczeniami wymagań.";

function people(count: number) {
  if (count === 1) return "1 osoba";
  const last = count % 10;
  const teen = count % 100 >= 12 && count % 100 <= 14;
  return `${count} ${last >= 2 && last <= 4 && !teen ? "osoby" : "osób"}`;
}

export function EvidenceMark({ status }: { status: EvidenceStatus }) {
  const Icon = statusIcons[status];
  return (
    <span className="evidence-mark" data-status={status}>
      <Icon aria-hidden="true" size={16} />
      {evidenceLabels[status]}
    </span>
  );
}

function EvidenceRow({ item }: { item: Evidence }) {
  return (
    <li className="evidence-row">
      <div className="evidence-head">
        <span className="evidence-requirement">{item.requirement}</span>
        <EvidenceMark status={item.status} />
      </div>
      {item.quote && item.source ? (
        <details className="evidence-quote">
          <summary>
            Pokaż zdanie {sourceLabels[item.source]}
            <ChevronDown aria-hidden="true" size={16} />
          </summary>
          <blockquote>„{item.quote}”</blockquote>
        </details>
      ) : (
        <p className="evidence-none">Aplikacja nie wspomina o tym wymaganiu.</p>
      )}
    </li>
  );
}

export function ShortlistPage() {
  const { id } = useParams();
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const job = state.jobs.find((x) => x.id === id && x.companyId === person.companyId);
  const [selected, setSelected] = useState<string[]>([]);
  const [invited, setInvited] = useState<string[] | null>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (invited) resultRef.current?.focus();
  }, [invited]);

  if (!job) return <NotFound />;
  const requirements = job.requirements ?? [];
  const applications = state.applications
    .filter((x) => x.jobId === job.id)
    .sort((a, b) => a.events[0].at.localeCompare(b.events[0].at));
  const open = (a: Application) => (shortlistStages as readonly Stage[]).includes(a.stage);
  const waiting = applications.filter(open);
  const decided = applications.filter((a) => !open(a));
  const full = selected.length >= SHORTLIST_SIZE;
  const ready = selected.length === SHORTLIST_SIZE;
  const missingCount = SHORTLIST_SIZE - selected.length;

  function toggle(applicationId: string, checked: boolean) {
    setSelected((current) =>
      checked
        ? current.includes(applicationId) || current.length >= SHORTLIST_SIZE
          ? current
          : [...current, applicationId]
        : current.filter((x) => x !== applicationId),
    );
  }
  function invite() {
    if (!ready) return;
    if (run({ type: "invite", applicationIds: selected, note: INVITE_NOTE })) {
      setInvited(selected);
      setSelected([]);
    }
  }

  const header = (
    <>
      <div className="record-breadcrumb">
        <BackLink to="/app/oferty">Wróć do ofert</BackLink>
      </div>
      <PageTitle>Wybierz osoby do rozmowy</PageTitle>
      <p className="shortlist-job">
        {job.title} · {people(applications.length)} zgłoszonych
      </p>
    </>
  );

  if (invited) {
    const names = applications.filter((a) => invited.includes(a.id));
    return (
      <section className="shortlist">
        {header}
        <div className="record-sheet shortlist-result" role="status">
          <h2 ref={resultRef} tabIndex={-1}>
            Na rozmowę zaproszono {people(names.length)}
          </h2>
          <ul className="shortlist-names ph-no-capture">
            {names.map((a) => (
              <li key={a.id}>
                <Link to={`/app/kandydaci/${a.id}`}>{a.candidateName}</Link>
                <span className="record-stage">{stageLabels[a.stage]}</span>
              </li>
            ))}
          </ul>
          <div className="shortlist-waiting">
            <h3>
              {waiting.length
                ? `Na odpowiedź nadal ${people(waiting.length).endsWith("osoby") ? "czekają" : "czeka"} ${people(waiting.length)}`
                : "Nikt nie czeka na odpowiedź"}
            </h3>
            {waiting.length > 0 && (
              <>
                <p className="record-caption">
                  Te osoby widzą w swoich aplikacjach status „{stageLabels.submitted}” albo „
                  {stageLabels.reviewed}”.
                </p>
                <ul className="shortlist-names ph-no-capture">
                  {waiting.map((a) => (
                    <li key={a.id}>
                      <Link to={`/app/kandydaci/${a.id}`}>{a.candidateName}</Link>
                      <span>{stageLabels[a.stage]}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="record-actions">
            <Link className={buttonVariants({ variant: "outline" })} to="/app/kandydaci">
              Przejdź do kandydatów
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="shortlist">
      {header}
      {!requirements.length ? (
        <Empty>
          <p className="mb-4">
            Ta oferta nie ma jeszcze wymagań do sprawdzenia. Dopisz je w edycji oferty, po jednym w
            wierszu.
          </p>
          <Link className={buttonVariants({ variant: "outline" })} to={`/app/oferty/${job.id}`}>
            Edytuj ofertę
          </Link>
        </Empty>
      ) : !waiting.length ? (
        <Empty>Wszystkie zgłoszenia do tej oferty mają już decyzję.</Empty>
      ) : (
        <>
          <p className="shortlist-lead">
            Zaznacz {people(SHORTLIST_SIZE)}, z którymi chcesz porozmawiać. Przy każdym wymaganiu z
            ogłoszenia widzisz, czy aplikacja podaje konkretny przykład, tylko deklarację, czy nic o
            nim nie mówi. Otwórz zdanie, zanim zdecydujesz.
          </p>
          <Notice>
            Prototyp: statusy wyznacza prosta reguła na tekście aplikacji (liczba albo opis tego, co
            ktoś zrobił), a nie ocena AI. Match Score to symulowane dopasowanie tekstu do oferty,
            nie szansa zatrudnienia.
          </Notice>
          <ul className="evidence-legend" aria-label="Legenda statusów">
            {(["example", "claim", "missing"] as const).map((status) => (
              <li key={status}>
                <EvidenceMark status={status} />
              </li>
            ))}
          </ul>
          <ol className="shortlist-list" aria-label="Zgłoszenia czekające na decyzję">
            {waiting.map((a) => {
              const evidence = assessApplication(requirements, a);
              const examples = evidence.filter((x) => x.status === "example").length;
              const checked = selected.includes(a.id);
              const locked = full && !checked;
              return (
                <li
                  key={a.id}
                  className="record-sheet shortlist-card ph-no-capture"
                  data-selected={checked}
                >
                  <div className="shortlist-card-head">
                    <label className="shortlist-pick">
                      <Checkbox
                        checked={checked}
                        disabled={locked}
                        onCheckedChange={(value) => toggle(a.id, value)}
                        aria-label={`Wybierz do rozmowy: ${a.candidateName}`}
                        aria-describedby={locked ? "shortlist-full" : undefined}
                      />
                      <span>
                        <strong>{a.candidateName}</strong>
                        <span className="record-caption">
                          Przykłady przy {examples} z {evidence.length} wymagań
                        </span>
                      </span>
                    </label>
                    <MatchScore score={a.score} />
                  </div>
                  <ul className="evidence-list" aria-label={`Wymagania: ${a.candidateName}`}>
                    {evidence.map((item) => (
                      <EvidenceRow key={item.requirement} item={item} />
                    ))}
                  </ul>
                  <Link className="shortlist-open" to={`/app/kandydaci/${a.id}`}>
                    Otwórz całą aplikację
                  </Link>
                </li>
              );
            })}
          </ol>
          {decided.length > 0 && (
            <div className="shortlist-decided">
              <h2>Już z decyzją</h2>
              <ul className="shortlist-names ph-no-capture">
                {decided.map((a) => (
                  <li key={a.id}>
                    <Link to={`/app/kandydaci/${a.id}`}>{a.candidateName}</Link>
                    <span>{stageLabels[a.stage]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="shortlist-bar">
            <p aria-live="polite">
              Wybrano {selected.length} z {SHORTLIST_SIZE}
              {full && (
                <span id="shortlist-full" className="record-caption">
                  {" "}
                  Odznacz kogoś, aby zmienić wybór.
                </span>
              )}
            </p>
            <Button disabled={!ready} onClick={invite}>
              {ready
                ? `Zaproś ${people(SHORTLIST_SIZE)} na rozmowę`
                : `Zaproś na rozmowę (wybierz jeszcze ${missingCount})`}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
