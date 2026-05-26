// Build-time syntax highlighting for the side-by-side code comparison.
//
// Reads the sample source/sidecar pairs under samples/, highlights them with
// Shiki (the .trellis side uses the vendored TextMate grammar), and writes the
// resulting static HTML to data/codesamples.json for the Hugo layout to embed.
//
// Run via `npm run build:highlight`. No client-side highlighting happens.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createHighlighter } from "shiki";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const THEME = "github-dark";

// Tab order on the page is the order of this list. Each entry pairs a native
// source file with its ideal .trellis sidecar, chosen to show a distinct
// handle idiom (see trellis/skill/addendums/).
const SAMPLES = [
  {
    id: "ruby",
    label: "Ruby / Rails",
    lang: "ruby",
    source: "samples/ruby/create_subscription.rb",
    sidecar: "samples/ruby/create_subscription.rb.trellis",
  },
  {
    id: "go",
    label: "Go",
    lang: "go",
    source: "samples/go/proration.go",
    sidecar: "samples/go/proration.go.trellis",
  },
  {
    id: "typescript",
    label: "TypeScript",
    lang: "typescript",
    source: "samples/typescript/invoice_service.ts",
    sidecar: "samples/typescript/invoice_service.ts.trellis",
  },
  {
    id: "sql",
    label: "SQL",
    lang: "sql",
    source: "samples/sql/monthly_revenue.sql",
    sidecar: "samples/sql/monthly_revenue.sql.trellis",
  },
];

// The .trellis grammar isn't bundled with Shiki — load the vendored TextMate
// grammar and register it under a predictable language id.
//
// Canonical source: norlinga/tree-sitter-trellis, editors/vscode/syntaxes/
// trellis.tmLanguage.json (co-located with grammar.js and queries/highlights.scm).
// The copy in scripts/grammars/ is vendored from there; re-copy it after any
// upstream grammar change, then re-run this script.
const trellisGrammar = JSON.parse(
  await readFile(join(repo, "scripts/grammars/trellis.tmLanguage.json"), "utf8"),
);
trellisGrammar.name = "trellis";

const highlighter = await createHighlighter({
  themes: [THEME],
  langs: ["ruby", "go", "typescript", "sql", trellisGrammar],
});

const render = (code, lang) =>
  highlighter.codeToHtml(code.replace(/\n+$/, ""), { lang, theme: THEME });

const samples = {};
for (const s of SAMPLES) {
  const [source, sidecar] = await Promise.all([
    readFile(join(repo, s.source), "utf8"),
    readFile(join(repo, s.sidecar), "utf8"),
  ]);
  samples[s.id] = {
    label: s.label,
    sourceFile: basename(s.source),
    sidecarFile: basename(s.sidecar),
    sourceHtml: render(source, s.lang),
    sidecarHtml: render(sidecar, "trellis"),
  };
}

await mkdir(join(repo, "data"), { recursive: true });
await writeFile(
  join(repo, "data", "codesamples.json"),
  JSON.stringify({ order: SAMPLES.map((s) => s.id), samples }, null, 2) + "\n",
);

console.log(`Highlighted ${SAMPLES.length} sample pairs → data/codesamples.json`);
