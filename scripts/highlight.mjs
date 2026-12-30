// Build-time syntax highlighting for the side-by-side code comparison.
//
// Reads the sample source/sidecar pairs under samples/, highlights them with
// Shiki (the .trellis side uses the vendored TextMate grammar), and writes the
// resulting static HTML to data/codesamples.json for the Hugo layout to embed.
//
// Run via `npm run build:highlight`. No client-side highlighting happens.

import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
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

// ── Inline `trellis` fences in prose ──────────────────────────────────────
//
// The side-by-side comparison above is hand-curated. Markdown pages (the
// Get Started guide, the FAQ, …) also embed `.trellis` snippets in plain
// ```trellis fenced code blocks. Shiki can't run inside Hugo, so we
// pre-render every such fence here and key it by a content hash. The Hugo
// codeblock render hook (layouts/_default/_markup/render-codeblock-trellis.html)
// hashes the same fence body and swaps in the matching HTML; a miss falls back
// to a plain <pre>. Re-run this script after editing any prose snippet.
//
// Hash + normalization MUST match the render hook exactly:
//   node: sha256(code.replace(/\n+$/, ""))   hugo: sha256 (strings.TrimRight "\n" .Inner)
const normalize = (code) => code.replace(/\n+$/, "");
const hashKey = (code) => createHash("sha256").update(normalize(code)).digest("hex");

async function markdownFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await markdownFiles(full)));
    else if (entry.name.endsWith(".md")) out.push(full);
  }
  return out;
}

const FENCE = /^```trellis[^\n]*\n([\s\S]*?)^```/gm;
const snippets = {};
let snippetCount = 0;
for (const file of await markdownFiles(join(repo, "content"))) {
  const md = await readFile(file, "utf8");
  for (const m of md.matchAll(FENCE)) {
    const code = normalize(m[1]);
    const key = hashKey(code);
    if (snippets[key]) continue;
    snippets[key] = render(code, "trellis");
    snippetCount++;
  }
}

await writeFile(
  join(repo, "data", "trellis_snippets.json"),
  JSON.stringify(snippets, null, 2) + "\n",
);

console.log(`Highlighted ${snippetCount} inline trellis snippet(s) → data/trellis_snippets.json`);
