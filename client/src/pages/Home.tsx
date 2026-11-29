import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  LockKeyhole,
  Play,
  Search,
  TerminalSquare,
} from "lucide-react";
import { allQuestions, units, type Question } from "@/data/question-bank";

const COMPILER_ORIGIN = "https://onecompiler.com";
const CODE_STORAGE_KEY = "zubi-c-code-v1";
const PROGRESS_STORAGE_KEY = "zubi-c-progress-v1";
const compilerUrl = `${COMPILER_ORIGIN}/embed/c?theme=dark&hideLanguageSelection=true&hideNew=true&hideNewFileOption=true&hideTitle=true&hideEditorOptions=true&listenToEvents=true&codeChangeEvent=true&fontSize=14`;

type SavedCode = Record<string, string>;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function QuestionNav({
  selectedId,
  attempted,
  onSelect,
  query,
}: {
  selectedId: string;
  attempted: Set<string>;
  onSelect: (question: Question) => void;
  query: string;
}) {
  const [openUnits, setOpenUnits] = useState<Set<string>>(() => new Set(["unit-1"]));
  const term = query.trim().toLowerCase();
  return (
    <div className="unit-list">
      {units.map((unit) => {
        const matching = unit.questions.filter((question) =>
          `${question.title} ${question.prompt} Q${question.number}`.toLowerCase().includes(term),
        );
        if (term && matching.length === 0) return null;
        const expanded = term.length > 0 || openUnits.has(unit.id) || unit.questions.some((question) => question.id === selectedId);
        return (
          <section className="unit-section" key={unit.id}>
            <button
              type="button"
              className="unit-toggle"
              onClick={() =>
                setOpenUnits((previous) => {
                  const next = new Set(previous);
                  if (next.has(unit.id)) next.delete(unit.id);
                  else next.add(unit.id);
                  return next;
                })
              }
              aria-expanded={expanded}
            >
              <span className="unit-chevron">{expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
              <span className="unit-label">{unit.label}</span>
              <span className="unit-count">{term ? matching.length : unit.count}</span>
            </button>
            {expanded && (
              <div className="question-list">
                {matching.map((question) => {
                  const active = selectedId === question.id;
                  const done = attempted.has(question.id);
                  return (
                    <button
                      key={question.id}
                      type="button"
                      className={`question-link${active ? " active" : ""}`}
                      onClick={() => onSelect(question)}
                      aria-current={active ? "page" : undefined}
                    >
                      <span className="question-number">{String(question.number).padStart(2, "0")}</span>
                      <span className="question-link-title">{question.title.trim()}</span>
                      {done && <Check className="question-done" size={14} aria-label="Run" />}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default function Home() {
  const [selectedId, setSelectedId] = useState("u1-q1");
  const [query, setQuery] = useState("");
  const [codeById, setCodeById] = useState<SavedCode>(() => readStorage(CODE_STORAGE_KEY, {}));
  const [attempted, setAttempted] = useState<Set<string>>(
    () => new Set(readStorage<string[]>(PROGRESS_STORAGE_KEY, [])),
  );
  const [frameReady, setFrameReady] = useState(false);
  const [runRequested, setRunRequested] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const activeQuestion = useMemo(
    () => allQuestions.find((question) => question.id === selectedId) ?? allQuestions[0],
    [selectedId],
  );
  const activeUnit = units.find((unit) => unit.id === activeQuestion.unitId) ?? units[0];
  const activeIndex = allQuestions.findIndex((question) => question.id === activeQuestion.id);
  const completionCount = attempted.size;

  useEffect(() => {
    const handleCompilerMessage = (event: MessageEvent) => {
      if (
        event.origin !== COMPILER_ORIGIN ||
        event.source !== iframeRef.current?.contentWindow ||
        !event.data ||
        typeof event.data !== "object"
      ) {
        return;
      }
      const files = (event.data as { files?: Array<{ name?: string; content?: string }> }).files;
      const source = files?.find((file) => file.name?.endsWith(".c"))?.content ?? files?.[0]?.content;
      if (typeof source !== "string") return;
      setCodeById((previous) => {
        const next = { ...previous, [activeQuestion.id]: source };
        try {
          localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // The compiler remains usable when browser storage is unavailable.
        }
        return next;
      });
    };
    window.addEventListener("message", handleCompilerMessage);
    return () => window.removeEventListener("message", handleCompilerMessage);
  }, [activeQuestion.id]);

  useEffect(() => {
    setFrameReady(false);
    setRunRequested(false);
  }, [activeQuestion.id]);

  const selectQuestion = (question: Question) => {
    setSelectedId(question.id);
    setQuery("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const populateCompiler = (code: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        eventType: "populateCode",
        language: "c",
        files: [{ name: "main.c", content: code }],
      },
      COMPILER_ORIGIN,
    );
  };

  const handleCompilerLoad = () => {
    const code = codeById[activeQuestion.id] ?? activeQuestion.code;
    // Give the embedded editor time to register its documented message listener.
    window.setTimeout(() => {
      populateCompiler(code);
      setFrameReady(true);
    }, 650);
  };

  const runCode = () => {
    if (!frameReady) return;
    const next = new Set(attempted);
    next.add(activeQuestion.id);
    setAttempted(next);
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // Progress tracking is optional; execution remains available.
    }
    setRunRequested(true);
    window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage({ eventType: "triggerRun" }, COMPILER_ORIGIN);
    }, 80);
  };

  const openFullScreenCompiler = () => {
    const compilerWindow = window.open(compilerUrl, "_blank");
    if (!compilerWindow) return;
    const code = codeById[activeQuestion.id] ?? activeQuestion.code;
    const message = {
      eventType: "populateCode",
      language: "c",
      files: [{ name: "main.c", content: code }],
    };
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (compilerWindow.closed || attempts >= 20) {
        window.clearInterval(timer);
        return;
      }
      compilerWindow.postMessage(message, COMPILER_ORIGIN);
      attempts += 1;
    }, 350);
  };

  const resetCode = () => {
    setCodeById((previous) => {
      const next = { ...previous };
      delete next[activeQuestion.id];
      try {
        localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Reset still applies to the open editor.
      }
      return next;
    });
    populateCompiler(activeQuestion.code);
  };

  const copySampleInput = async () => {
    if (!activeQuestion.sampleInput) return;
    try {
      await navigator.clipboard.writeText(activeQuestion.sampleInput);
    } catch {
      // The input remains visible for manual entry if clipboard access is blocked.
    }
  };

  return (
    <div className="zubi-app">
      <header className="topbar">
        <a className="brand" href="/" aria-label="ZUBI-C home">
          <span className="brand-mark"><Code2 size={20} strokeWidth={2.4} /></span>
          <span className="brand-name">ZUBI<span>-</span>C</span>
        </a>
        <div className="topbar-center">
          <span className="topbar-dot" />
          <span>PROGRAMMING PRACTICE</span>
          <span className="topbar-divider">/</span>
          <span className="topbar-course">PPS / CPDS · MID-1</span>
        </div>
        <a className="compiler-link" href="https://onecompiler.com/c" target="_blank" rel="noreferrer">
          <span>Powered by OneCompiler</span><ExternalLink size={14} />
        </a>
      </header>

      <div className="app-layout">
        <aside className="sidebar">
          <div className="sidebar-heading">
            <div>
              <p className="eyebrow">QUESTION BANK</p>
              <h1>Practice set</h1>
            </div>
            <span className="question-total">41</span>
          </div>
          <div className="progress-block">
            <div className="progress-copy"><span>Run at least once</span><span>{completionCount} / 41</span></div>
            <div className="progress-track"><span style={{ width: `${Math.min(100, (completionCount / 41) * 100)}%` }} /></div>
          </div>
          <label className="search-box">
            <Search size={15} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find a question…"
              aria-label="Search questions"
            />
            <kbd>/</kbd>
          </label>
          <QuestionNav selectedId={activeQuestion.id} attempted={attempted} onSelect={selectQuestion} query={query} />
          <div className="sidebar-foot"><LockKeyhole size={13} /><span>Question text is fixed</span></div>
        </aside>

        <main className="workspace">
          <div className="workspace-topline">
            <div className="breadcrumbs"><BookOpen size={14} /><span>{activeUnit.label}</span><ChevronRight size={13} /><span>{activeUnit.title}</span></div>
            <span className="fixed-pill"><LockKeyhole size={12} /> FIXED QUESTION</span>
          </div>

          <section className="question-card" aria-labelledby="question-heading">
            <div className="question-card-meta">
              <span className="question-id">QUESTION {String(activeQuestion.number).padStart(2, "0")}</span>
              <span className="question-position">{String(activeIndex + 1).padStart(2, "0")} <span>/</span> 41</span>
            </div>
            <h2 id="question-heading">{activeQuestion.title.trim()}</h2>
            <p className="question-prompt">{activeQuestion.prompt}</p>
            <div className="question-card-foot">
              <span className="readonly-note"><LockKeyhole size={13} /> Read-only question · {activeUnit.label}</span>
              {activeQuestion.sampleInput && (
                <button className="sample-input" type="button" onClick={copySampleInput} title="Copy sample input">
                  <span className="sample-label">TRY INPUT</span>
                  <code>{activeQuestion.sampleInput}</code>
                  <span className="copy-label">COPY</span>
                </button>
              )}
            </div>
          </section>

          <section className="compiler-panel" aria-label="C editor and compiler output">
            <div className="compiler-heading">
              <div className="compiler-title-group">
                <div className="terminal-icon"><TerminalSquare size={17} /></div>
                <div><h3>Code workspace</h3><p>C · GCC · stdin enabled</p></div>
              </div>
              <div className="compiler-actions">
                <button className="fullscreen-button" type="button" onClick={openFullScreenCompiler}>
                  <ExternalLink size={13} /> Full screen
                </button>
                <button className="reset-button" type="button" onClick={resetCode} title="Restore this question's sample code">Reset code</button>
                <button className="run-button" type="button" onClick={runCode} disabled={!frameReady}>
                  <Play size={14} fill="currentColor" /> {frameReady ? "Run code" : "Loading compiler"}
                </button>
              </div>
            </div>
            <div className="compiler-caption">
              <span>1. Starter code is loaded. 2. Enter your values in STDIN. 3. Run to see the output in Result below. On mobile, open full screen if the keyboard will not appear.</span>
              <span className="save-status"><span /> Draft saves per question</span>
            </div>
            <div className="run-steps" aria-label="How to run this question">
              <div className="run-step"><span className="run-step-number">01</span><span><strong>Code provided</strong><small>Edit the sample if you like.</small></span></div>
              <div className="run-step"><span className="run-step-number">02</span><span><strong>Enter values</strong><small>Type them in the STDIN box.</small></span></div>
              <div className="run-step"><span className="run-step-number">03</span><span><strong>Run &amp; view output</strong><small>Results appear in the panel below.</small></span></div>
            </div>
            <div className="compiler-frame-wrap">
              <iframe
                key={activeQuestion.id}
                ref={iframeRef}
                className="compiler-frame"
                title={`OneCompiler C editor for ${activeQuestion.title}`}
                src={compilerUrl}
                onLoad={handleCompilerLoad}
                loading="eager"
                referrerPolicy="no-referrer"
                allow="clipboard-read; clipboard-write"
              />
              {!frameReady && <div className="compiler-loading"><span className="loading-ring" /><span>Connecting to C compiler…</span></div>}
            </div>
            <div className="compiler-footer">
              <span><span className="online-dot" /> Compiler ready {runRequested ? "· Run requested — see output above" : "· Ready to run"}</span>
              <a href="https://onecompiler.com/apis/embed-editor" target="_blank" rel="noreferrer">About this compiler <ExternalLink size={12} /></a>
            </div>
          </section>

          <div className="workspace-bottom">
            <div className="tip-card"><span className="tip-symbol">i</span><p>Try the sample input, then change it. Your code edits stay with this question on this browser.</p></div>
            <div className="question-stepper">
              <button
                type="button"
                className="step-button"
                disabled={activeIndex <= 0}
                onClick={() => selectQuestion(allQuestions[activeIndex - 1])}
                aria-label="Previous question"
              >Previous</button>
              <button
                type="button"
                className="step-button step-next"
                disabled={activeIndex >= allQuestions.length - 1}
                onClick={() => selectQuestion(allQuestions[activeIndex + 1])}
              >Next question <ChevronRight size={14} /></button>
            </div>
          </div>
          <footer className="page-footer"><span>ZUBI-C</span><span>Fixed C question bank · Made by Zubeir</span></footer>
        </main>
      </div>
    </div>
  );
}
