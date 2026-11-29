# ZUBI-C implementation plan

## Product and implementation

Build ZUBI-C as a black-themed, responsive C practice site based on the user-provided 46-page PPS/CPDS question bank. Present its 41 fixed questions under three units (19, 18, and 4 questions). Store the question bank as read-only source data; provide no interface for editing question text. For each selected question, load editable sample C code and output directly below. Show a native input text area only when the active C code reads stdin, followed by Run and output. Automatically run no-input starter programs when their question is selected, so output appears without requiring values or a Run tap. Persist code and input drafts separately per question in local storage. The Express server validates request sizes and rate-limits compile requests before forwarding C code and stdin to Wandbox's sandboxed compile API; it returns program/compiler output to the UI. Display “Made by Zubair” as a large, colorful byline beside the ZUBI-C brand at the top of the page.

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
- `client/src/pages/Home.tsx`: question navigation, fixed prompt display, local per-question code/input persistence, native editor/input/output fields, and author credit.
- `client/src/index.css`: dark visual system, code/input/output fields, and responsive layouts.
- `server/_core/index.ts`: health route and bounded server-side compile proxy to the external C sandbox API.
- `client/public/manus-routes.json`: current static website route manifest served at `/manus-routes.json`.

## Dependencies and constraints

Use the installed React/TypeScript stack and a server-side proxy to Wandbox's C compile endpoint. The browser sends the C source and stdin only to the same-origin server route; the server fixes the compiler to GCC and applies source/input size limits, request rate limits, and an upstream timeout. Do not execute arbitrary learner code directly in the website server. Question text ships as static application data and is not user-editable.
