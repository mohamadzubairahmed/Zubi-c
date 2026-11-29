# ZUBI-C implementation plan

## Product and implementation

Build ZUBI-C as a black-themed, responsive C practice site based on the user-provided 46-page PPS/CPDS question bank. Present its 41 fixed questions under three units (19, 18, and 4 questions). Store the question bank as read-only source data; provide no interface for editing question text. For each selected question, load its C starter code first; guide learners to enter values in the compiler's STDIN section, then run and read output in its Result section. Make the phone compiler area taller and provide a full-screen OneCompiler fallback carrying the selected question's code, for cases where the Android embedded frame will not open the keyboard. The selected question and code drafts persist locally. Compiler integration uses OneCompiler's documented C editor iframe, which performs the isolated compile/run; the website does not execute learner code on its own server. The run button sends the documented trigger event to that iframe. Code changes are captured only from the trusted compiler iframe origin and stored by question ID. Display the requested “Made by Zubeir” credit.

## Design

- **Design Movement:** Terminal-native, black-on-black developer tooling with restrained neon signal color.
- **Core Principles:** Readable first; fixed curriculum; practical compile-and-see loop; mobile-friendly navigation.
- **Color Philosophy:** Near-black surfaces echo an IDE; soft ivory keeps question text comfortable; mint marks active/run states without turning the page into a gaming dashboard.
- **Layout Paradigm:** Narrow curriculum rail beside a flexible question-and-compiler workspace; collapses into a compact layout on small screens.
- **Signature Elements:** ZUBI-C code-mark wordmark; thin mint active-question bar; compact numbered question chips.
- **Interaction Philosophy:** Question text is always immutable; switching questions is immediate; code edits remain local to the learner; run/result controls stay with the selected exercise.
- **Animation:** Short, quiet transitions for active states only; no motion in the editor and respect reduced-motion preferences.
- **Typography System:** System sans for reading; monospace for question indices and compiler labels; generous line-height for long prompts.
- **Brand Essence:** A fixed C question bank made runnable for first-year students. Personality: focused, direct, dependable.
- **Brand Voice:** Clear instructions, no filler. Examples: “Choose a question. Make it run.” and “Your code is yours. The question stays fixed.”
- **Wordmark & Logo:** Custom `</>` code mark beside uppercase ZUBI-C text.
- **Signature Brand Color:** Soft mint `#A6F3C1` against charcoal black.

## Project structure

- `client/src/data/question-bank.ts`: fixed unit/question metadata, read-only prompt copy, sample stdin hints, and default C snippets.
- `client/src/pages/Home.tsx`: question navigation, fixed prompt display, local per-question code persistence, OneCompiler iframe messaging, run-order instructions, and author credit.
- `client/src/index.css`: dark visual system, compiler frame, and responsive layouts.
- `server/_core/index.ts`: retain starter server and health route; code execution remains with the embedded compiler provider.
- `client/public/manus-routes.json`: current static website route manifest served at `/manus-routes.json`.

## Dependencies and constraints

Use the installed React/TypeScript stack and OneCompiler's documented iframe interface. The embedded runner requires network access to `onecompiler.com`; its editor, stdin, execution, and output are served by OneCompiler. Follow its iframe messaging contract, validate message origin/source, and do not attempt to read the cross-origin compiler DOM. Do not introduce local arbitrary-code execution or require a provider API key. Question text ships as static application data and is not user-editable.
