import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { spelHtml, fieldHtml, fontCss } from "../spel-html.js";

test("spelHtml(): a span placed at leftvw/topvw, from the record's fields", () => {
  assert.equal(
    spelHtml({ id: "a-0", string: "a", leftvw: 1.5, topvw: 2 }),
    `<span id="a-0" class="spel" style="left:1.5vw;top:2vw;white-space:pre">a</span>`);
});

test("spelHtml(): a hand edit of leftvw/topvw is what is played; a stored html is ignored", () => {
  const h = spelHtml({ id: "s", string: "s", leftvw: 10, topvw: 6.5, html: `<span id="s" class="spel" style="left:10vw;top:7.5vw">s</span>` });
  assert.match(h, /left:10vw;top:6\.5vw/);
  assert.doesNotMatch(h, /7\.5/);
});

test("spelHtml(): indentvw gives text-indent; 0 or none gives none", () => {
  assert.match(spelHtml({ id: "a", string: "a b", leftvw: 0, topvw: 0, indentvw: 3.2 }), /white-space:pre;text-indent:3\.2vw"/);
  assert.doesNotMatch(spelHtml({ id: "a", string: "a", leftvw: 0, topvw: 0, indentvw: 0 }), /text-indent/);
});

test("spelHtml(): `inner` (markup) is used as it is, `string` is escaped", () => {
  assert.match(spelHtml({ id: "a", string: "stars", inner: "<cite>stars</cite>", leftvw: 0, topvw: 0 }), />\<cite>stars<\/cite><\/span>$/);
  assert.match(spelHtml({ id: "a", string: "a<b & c>", leftvw: 0, topvw: 0 }), />a&lt;b &amp; c&gt;<\/span>$/);
});

test("spelHtml(): the id is escaped for an attribute; `visible` adds the class", () => {
  const h = spelHtml({ id: `a"b<&`, string: "x", leftvw: 0, topvw: 0 }, { visible: true });
  assert.match(h, /^<span id="a&quot;b&lt;&amp;" class="spel visible"/);
});

test("spelHtml(): a font name gives family and size from `fonts`; an unknown name throws", () => {
  const fonts = { cursive: { family: "Liu Jian Mao Cao", sizeVw: 5 }, mono: "Spline Sans Mono" };
  assert.match(spelHtml({ id: "a", string: "字", font: "cursive", leftvw: 0, topvw: 0 }, { fonts }),
    /white-space:pre;font-family:'Liu Jian Mao Cao', serif;font-size:5vw"/);
  assert.equal(fontCss("mono", fonts), "font-family:'Spline Sans Mono', serif");
  assert.equal(fontCss(null, fonts), "");
  assert.throws(() => spelHtml({ id: "a", string: "a", font: "nope", leftvw: 0, topvw: 0 }, { fonts }), /font "nope".*known: cursive, mono/);
});

test("fieldHtml(): a Map's spans in order; the Map's key is the id of a record without one", () => {
  const spels = new Map([["x_0", { string: "x", leftvw: 0, topvw: 0 }], ["y", { id: "y", string: "y", leftvw: 1, topvw: 0 }]]);
  assert.equal(fieldHtml(spels),
    `<span id="x_0" class="spel" style="left:0vw;top:0vw;white-space:pre">x</span>`
    + `<span id="y" class="spel" style="left:1vw;top:0vw;white-space:pre">y</span>`);
});

// The data of the engine's own demo (nbks/data) is migrated: records of
// facts, no stored html, and a span for each, placed where it says.
test("fieldHtml(): the demo's spels (nbks/data/spels.json) have no html, and each gets its span", { skip: !existsSync(new URL("../nbks/data/spels.json", import.meta.url)) }, () => {
  const entries = JSON.parse(readFileSync(new URL("../nbks/data/spels.json", import.meta.url), "utf8"));
  assert.ok(entries.length > 0);
  const spans = fieldHtml(new Map(entries)).split(/(?=<span id=)/);
  assert.equal(spans.length, entries.length);
  entries.forEach(([key, spel], i) => {
    assert.ok(!("html" in spel), `${key} still has html`);
    assert.ok(spans[i].startsWith(`<span id="${key}" class="spel" style="left:${spel.leftvw}vw;top:${spel.topvw}vw;white-space:pre`), key);
  });
});
