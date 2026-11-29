#!/usr/bin/env node
// One-time migration of a spels.json from records that carry `html` to
// records that do not: the player makes each span from the record's
// fields (spelHtml in spel-html.js), so the fields are the one truth.
//
//   node scripts/migrate-spels-html.mjs spels.json [more.json ...]
//        [--config config.json] [--write]
//     without --write, only checks and reports
//
// For each record that has an `html` it
//  1. makes the span the player will make (spelHtml) and compares it with
//     the stored `html`: identical (apart from the `white-space:pre` that
//     the older spels.json files lack, which changes nothing for a
//     spel without spaces), or DIFFERENT, which is reported with the
//     numbers that differ. The fields win: a record edited by hand in
//     `leftvw`/`topvw` but not in its `html` is exactly the case this
//     migration is for;
//  2. adds `inner` (after `string`) if the stored span's content is not
//     just the escaped `string` (a spel with markup in it);
//  3. with --write, removes `html` and writes the file in the same
//     layout (one record a line).
// A record with no `html` is left alone, so it can be run again. The
// config (--config) supplies the `fonts` table for records that name a
// `font`.
import { readFileSync, writeFileSync } from "node:fs";
import { spelHtml, escapeText } from "../spel-html.js";

const args = process.argv.slice(2);
const write = args.includes("--write");
const ci = args.indexOf("--config");
const configFile = ci >= 0 ? args[ci + 1] : null;
const files = args.filter((a, i) => !a.startsWith("--") && (ci < 0 || i !== ci + 1));
if (!files.length) {
  console.error("usage: node scripts/migrate-spels-html.mjs spels.json [more.json ...] [--config config.json] [--write]");
  process.exit(1);
}
const fonts = configFile ? JSON.parse(readFileSync(configFile, "utf8")).fonts : undefined;

const spanParts = (html) => /^<span id="([^"]*)" class="spel" style="([^"]*)">([\s\S]*)<\/span>$/.exec(html);
const num = (style, prop) => { const m = new RegExp(`(?:^|;)${prop}:([^;]*)vw`).exec(style); return m ? Number(m[1]) : undefined; };

let problems = 0;
for (const file of files) {
  const entries = JSON.parse(readFileSync(file, "utf8"));
  let same = 0, noPre = 0, rich = 0, differ = 0, done = 0;
  const out = entries.map(([key, spel]) => {
    if (!("html" in spel)) return [key, spel];
    done++;
    const { html, ...rest } = spel;
    const parts = spanParts(html);
    if (!parts) { console.log(`${file}: ${key}: the html is not a plain span; left as it is`); problems++; return [key, spel]; }
    const inner = parts[3];
    const withInner = inner === escapeText(spel.string ?? "") ? rest : Object.fromEntries(Object.entries(rest).flatMap(([k, v]) => (k === "string" ? [[k, v], ["inner", inner]] : [[k, v]])));
    if (withInner.inner !== undefined) rich++;
    const id = spel.id ?? key;
    const made = spelHtml(withInner, { id, fonts });
    if (made === html) same++;
    else if (made.replace(";white-space:pre", "") === html) noPre++;
    else {
      differ++;
      const st = parts[2];
      const said = ["left", "top"].map((p) => `${p} ${num(st, p)}`).join(", ");
      console.log(`${file}: ${key}: the html differs from the fields (the fields win): html says ${said}; the fields say left ${spel.leftvw}, top ${spel.topvw}`
        + (num(st, "left") === spel.leftvw && num(st, "top") === spel.topvw ? `\n    html: ${html}\n    made: ${made}` : ""));
    }
    return [key, withInner];
  });
  console.log(`${file}: ${entries.length} records; ${done} with html: ${same} identical, ${noPre} identical but for white-space:pre, ${differ} differ; ${rich} with markup (inner)`);
  if (write && done) {
    writeFileSync(file, "[\n" + out.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
    console.log(`${file}: written`);
  }
}
if (problems) process.exitCode = 1;
