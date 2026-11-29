import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  LockKeyhole,
  Play,
  Search,
  TerminalSquare,
} from "lucide-react";
import { allQuestions, units, type Question } from "@/data/question-bank";

const CODE_STORAGE_KEY = "zubi-c-code-v1";
const INPUT_STORAGE_KEY = "zubi-c-stdin-v1";
const PROGRESS_STORAGE_KEY = "zubi-c-progress-v1";

type SavedCode = Record<string, string>;

function needsStdin(code: string) {
  return /\b(?:scanf|fscanf|fgets|getchar|getc|gets)\s*\(/.test(code);
}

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
  const [stdinById, setStdinById] = useState<SavedCode>(() => readStorage(INPUT_STORAGE_KEY, {}));
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [attempted, setAttempted] = useState<Set<string>>(
    () => new Set(readStorage<string[]>(PROGRESS_STORAGE_KEY, [])),
  );
  const activeQuestion = useMemo(
    () => allQuestions.find((question) => question.id === selectedId) ?? allQuestions[0],
    [selectedId],
  );
  const activeUnit = units.find((unit) => unit.id === activeQuestion.unitId) ?? units[0];
  const activeIndex = allQuestions.findIndex((question) => question.id === activeQuestion.id);
  const completionCount = attempted.size;

  const activeCode = codeById[activeQuestion.id] ?? activeQuestion.code;
  const activeStdin = stdinById[activeQuestion.id] ?? activeQuestion.sampleInput ?? "";

  const runQuestion = async (question: Question, code: string, stdin: string) => {
    setIsRunning(true);
    setOutput("Compiling and running…");
    try {
      const response = await fetch("/api/compile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, stdin }),
      });
      const result = await response.json() as { output?: string; error?: string; compilerOutput?: string; exitCode?: string | number };
      if (!response.ok) throw new Error(result.error ?? "The compiler could not run this code.");
      const lines = [result.output?.trimEnd(), result.compilerOutput?.trimEnd()].filter(Boolean);
      setOutput(lines.join("\n") || (result.exitCode === "0" || result.exitCode === 0 ? "Program finished with no output." : `Program exited with code ${result.exitCode ?? "unknown"}.`));
      const next = new Set(attempted);
      next.add(question.id);
      setAttempted(next);
      try {
        localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Progress tracking is optional; execution remains available.
      }
    } catch (error) {
      setOutput(error instanceof Error ? error.message : "Something went wrong while running your code.");
    } finally {
      setIsRunning(false);
    }
  };

  const selectQuestion = (question: Question) => {
    setSelectedId(question.id);
    const questionCode = codeById[question.id] ?? question.code;
    if (needsStdin(questionCode)) setOutput("");
    else void runQuestion(question, questionCode, stdinById[question.id] ?? question.sampleInput ?? "");
    setQuery("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateCode = (value: string) => {
    setCodeById((previous) => {
      const next = { ...previous, [activeQuestion.id]: value };
      try { localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(next)); } catch { /* Local persistence is optional. */ }
      return next;
    });
  };

  const updateStdin = (value: string) => {
    setStdinById((previous) => {
      const next = { ...previous, [activeQuestion.id]: value };
      try { localStorage.setItem(INPUT_STORAGE_KEY, JSON.stringify(next)); } catch { /* Local persistence is optional. */ }
      return next;
    });
  };

  const runCode = () => runQuestion(activeQuestion, activeCode, activeStdin);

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
          <span className="brand-credit">Made by <strong>Zubair</strong></span>
        </a>
        <div className="topbar-center">
          <span className="topbar-dot" />
          <span>PROGRAMMING PRACTICE</span>
          <span className="topbar-divider">/</span>
          <span className="topbar-course">PPS / CPDS · MID-1</span>
        </div>
        <span className="compiler-link">C COMPILER · GCC</span>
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

          <section className="compiler-panel" aria-label="C code, input, and output">
            <div className="compiler-heading">
              <div className="compiler-title-group">
                <div className="terminal-icon"><TerminalSquare size={17} /></div>
                <div><h3>Code workspace</h3><p>Code → Input → Output</p></div>
              </div>
              <div className="compiler-actions">
                <button className="reset-button" type="button" onClick={resetCode} title="Restore this question's sample code">Reset code</button>
              </div>
            </div>
            <div className="compiler-caption">
              <span>{needsStdin(activeCode) ? "Edit the sample, type your values in the input box, then tap Run." : "No input is needed. This program runs automatically when you open the question."}</span>
              <span className="save-status"><span /> Draft saves per question</span>
            </div>
            <div className="practice-flow">
              <label className="practice-field">
                <span className="practice-label"><Code2 size={14} /> CODE <small>Edit the sample program</small></span>
                <textarea className="code-editor" value={activeCode} onChange={(event) => updateCode(event.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="C code editor" />
              </label>
              {needsStdin(activeCode) ? (
                <label className="practice-field">
                  <span className="practice-label"><TerminalSquare size={14} /> INPUT <small>Tap here to type values</small></span>
                  <textarea className="stdin-editor" value={activeStdin} onChange={(event) => updateStdin(event.target.value)} placeholder="Enter input values here…" rows={3} autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" aria-label="Program input values" />
                </label>
              ) : (
                <div className="no-input-note"><span className="online-dot" /> No input required · output appears below</div>
              )}
              <button className="run-button practice-run" type="button" onClick={runCode} disabled={isRunning}>
                <Play size={14} fill="currentColor" /> {isRunning ? "Running…" : "Run code"}
              </button>
              <section className="output-panel" aria-live="polite" aria-label="Program output">
                <div className="practice-label"><span className="online-dot" /> OUTPUT <small>Program result appears here</small></div>
                <pre className="output-text">{output || "Your output will appear here after you run the code."}</pre>
              </section>
            </div>
            <div className="compiler-footer">
              <span><span className="online-dot" /> C compiler · input stays editable on your phone</span>
              <span>Made by Zubeir</span>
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
          <footer className="page-footer"><span>ZUBI-C</span><span>Fixed C question bank · Made by Zubair</span></footer>
        </main>
      </div>
    </div>
  );
}
