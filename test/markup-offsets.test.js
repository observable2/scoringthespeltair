// The offsets of an ofld or a clmn in the galley markup (ofld,2,-2
// clmn:right,-2): the parseMarkup and containment cells of
// nbks/scoring-template.html, run on a jsdom document. (Layout is not
// tested here: jsdom has none.)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

let JSDOM;
try { ({ JSDOM } = await import("jsdom")); } catch { /* jsdom is a notebook-kit dependency; skip without it */ }

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, "..", "nbks", "scoring-template.html"), "utf8");
const cells = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const body = (needle) => cells.find((c) => c.includes(needle));
const parseCell = body("const parseMarkup").replace(/^\s*display\(.*\)\s*$/gm, "");
const containCell = body("const containment").replace(/^\s*display\(.*\)\s*$/gm, "");

const setup = () => {
  const dom = new JSDOM("<!doctype html><body></body>");
  const { document, NodeFilter, Node } = dom.window;
  const make = new Function("document", "NodeFilter", "Node", "fonts", "engineFontCss",
    `${parseCell}\n${containCell}\nreturn { parseMarkup, containment }`);
  const { parseMarkup, containment } = make(document, NodeFilter, Node, {}, () => "");
  const galley = (markup) => { const div = document.createElement("div"); div.innerHTML = markup; return div; };
  return { parseMarkup, containment, galley };
};
const t = JSDOM ? test : test.skip;

t("parseMarkup: ofld and clmn take an offset after the name, across then down", () => {
  const { parseMarkup, galley } = setup();
  const p = parseMarkup(galley("<!--@ ofld,2,-2 clmn:right,-3 -->one two<!--@ /clmn /ofld -->"));
  assert.deepEqual([p.ofld[0].name, p.ofld[0].dx, p.ofld[0].dy], [undefined, 2, -2]);
  assert.deepEqual([p.clmn[0].name, p.clmn[0].dx, p.clmn[0].dy], ["right", -3, 0], "one number is across only");
});

t("parseMarkup: a number may be empty or end in vw; names may carry no comma", () => {
  const { parseMarkup, galley } = setup();
  const p = parseMarkup(galley("<!--@ ofld:a,,3.5 clmn:b,1.5vw,-0.25vw -->x<!--@ /clmn /ofld -->"));
  assert.deepEqual([p.ofld[0].name, p.ofld[0].dx, p.ofld[0].dy], ["a", 0, 3.5]);
  assert.deepEqual([p.clmn[0].name, p.clmn[0].dx, p.clmn[0].dy], ["b", 1.5, -0.25]);
});

t("parseMarkup: entities without an offset have none, and the old tokens still read", () => {
  const { parseMarkup, galley } = setup();
  const p = parseMarkup(galley("<!--@ chpt:one para clmn:left ofld -->a b<!--@ /ofld /clmn /para /chpt -->"));
  for (const k of ["chpt", "para", "clmn", "ofld"]) assert.equal("dx" in p[k][0], false, k);
  assert.equal(p.clmn[0].name, "left");
  assert.equal(p.spel.length, 2);
});

t("parseMarkup: a bad offset, or one on another kind or on a close, throws", () => {
  const { parseMarkup, galley } = setup();
  assert.throws(() => parseMarkup(galley("<!--@ ofld,a -->x<!--@ /ofld -->")), /Bad offset/);
  assert.throws(() => parseMarkup(galley("<!--@ ofld,1,2,3 -->x<!--@ /ofld -->")), /across and down only/);
  assert.throws(() => parseMarkup(galley("<!--@ para,2 -->x<!--@ /para -->")), /Only an opening ofld or clmn/);
  assert.throws(() => parseMarkup(galley("<!--@ ofld -->x<!--@ /ofld,2 -->")), /Only an opening ofld or clmn/);
  assert.throws(() => parseMarkup(galley("<!--@ ofld,Infinity -->x<!--@ /ofld -->")), /Bad offset/);
});

t("containment: a spel's offset is the sum of its ofld's and its clmn's; none gives 0", () => {
  const { parseMarkup, containment, galley } = setup();
  const p = parseMarkup(galley(
    "<!--@ ofld,2,-2 -->a <!--@ clmn:right,-3,1 -->b<!--@ /clmn --> c<!--@ /ofld --> <!--@ ofld -->d<!--@ /ofld --> e"));
  const c = containment(p);
  assert.deepEqual(p.spel.map((s) => s.text), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(c.map((x) => [x.shiftx, x.shifty]), [[2, -2], [-1, -1], [2, -2], [0, 0], [0, 0]]);
});

t("containment: only the innermost clmn counts, and keys and names are as before", () => {
  const { parseMarkup, containment, galley } = setup();
  const p = parseMarkup(galley("<!--@ ofld:o,1,1 clmn:x,5 -->a <!--@ clmn:y,7,2 -->b<!--@ /clmn --> c<!--@ /clmn /ofld -->"));
  const c = containment(p);
  assert.deepEqual(c.map((x) => [x.ofld, x.clmn, x.shiftx, x.shifty]), [["o", "x", 6, 1], ["o", "y", 8, 3], ["o", "x", 6, 1]]);
});
