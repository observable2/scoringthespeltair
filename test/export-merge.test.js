// The export's merge with the data folder (the "merge" cell of
// nbks/scoring-template.html, pure functions): run as the notebook has it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, "..", "nbks", "scoring-template.html"), "utf8");
const cell = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((body) => body.includes("const planExport"));
const { planExport, mergeExport, scoreTable, mergeConfig } =
  new Function(`${cell}\nreturn { planExport, mergeExport, scoreTable, mergeConfig }`)();

const spel = (id, ofld, extra = {}) => [id, { id, string: id, ofld, para: ofld, leftvw: 0, ...extra }];
const item = (id, duration = 100) => ({ id, duration });
const names = ["spels.json", "spels-raw.json", "paras.json", "scores.json", "scores-timeToRead.json", "config.json", "onsets.json"];
const empty = () => Object.fromEntries(names.map((n) => [n, null]));

// a folder with ofld1 exported, then edited by hand: a position moved, a score added
const a = ["a-0", "b-1", "c-2"].map((id) => spel(id, "ofld1"));
const edited = a.map(([id, s], i) => [id, i === 1 ? { ...s, leftvw: 7 } : s]);
const folder = () => ({
  ...empty(),
  "spels.json": [edited[2], edited[0], edited[1]],           // reordered by hand
  "spels-raw.json": a,
  "paras.json": [["a-0", "b-1", "c-2"]],
  "scores.json": [[item("a-0"), item("b-1"), item("c-2")], [item("c-2", 0), item("a-0", 50)], { generator: "shuffled" }],
  "scores-timeToRead.json": [[item("a-0"), item("b-1"), item("c-2")]],
  "config.json": { fadeOut: "score", durationScale: 1.5, fonts: { cursive: { family: "X" } } }
});
// the notebook: ofld1 as before, and a new ofld2
const b = ["d-3", "e-4"].map((id) => spel(id, "ofld2"));
const nb = () => ({
  spels: [...a, ...b], paras: [["a-0", "b-1", "c-2"], ["d-3", "e-4"]],
  scores: [[item("a-0"), item("b-1"), item("c-2")], [item("d-3", 200), item("e-4", 200)]],
  linear: [[item("a-0"), item("b-1"), item("c-2")], [item("d-3", 200), item("e-4", 200)]],
  onsets: null, withRaw: true
});

test("planExport: an ofld in the folder with hand edits is 'edited', a new one is 'new'", () => {
  const plan = planExport(nb(), folder());
  assert.deepEqual(plan.oflds.map((r) => [r.ofld, r.state]), [["ofld1", "edited"], ["ofld2", "new"]]);
  assert.equal(plan.oflds[0].edited, 1);
  assert.equal(plan.oflds[0].disk.scores, 3);
  assert.match(plan.oflds[0].notes.join(" "), /3 score\(s\) in the folder, 1 in the notebook/);
});

test("mergeExport: taking only the new ofld leaves the folder's ofld as it is and adds the new one", () => {
  const disk = folder();
  const m = mergeExport(nb(), disk, new Set(["ofld2"]));
  assert.deepEqual(m["spels.json"].slice(0, 3), disk["spels.json"], "hand reordering and edits kept");
  assert.deepEqual(m["spels.json"].slice(3), b);
  assert.deepEqual(m["spels-raw.json"].slice(0, 3), a);
  assert.deepEqual(m["scores.json"].slice(0, 3), disk["scores.json"], "the folder's scores, the generator too");
  assert.deepEqual(m["scores.json"][3].map((i) => i.id), ["d-3", "e-4"]);
  assert.equal(m["scores.json"].length, 4);
  assert.deepEqual(m["paras.json"], [["a-0", "b-1", "c-2"], ["d-3", "e-4"]]);
  assert.deepEqual(m["scores-timeToRead.json"].length, 2);
});

test("mergeExport: nothing taken gives the folder back", () => {
  const disk = folder();
  const m = mergeExport(nb(), disk, new Set());
  for (const name of ["spels.json", "spels-raw.json", "paras.json", "scores.json", "scores-timeToRead.json"])
    assert.deepEqual(m[name], disk[name], name);
});

test("mergeExport: replacing an ofld takes the notebook's spels, paras and scores for it", () => {
  const m = mergeExport(nb(), folder(), new Set(["ofld1", "ofld2"]));
  assert.deepEqual(m["spels.json"], nb().spels);
  assert.deepEqual(m["scores.json"], nb().scores);
});

test("mergeExport: an empty folder gets the notebook's own files", () => {
  const plan = planExport(nb(), empty());
  assert.deepEqual(plan.oflds.map((r) => r.state), ["new", "new"]);
  const m = mergeExport(nb(), empty(), new Set(["ofld1", "ofld2"]));
  assert.deepEqual(m["spels.json"], nb().spels);
  assert.deepEqual(m["paras.json"], nb().paras);
  assert.deepEqual(m["scores.json"], nb().scores);
});

test("an ofld only in the folder is an orphan: kept, unless dropped", () => {
  const disk = folder();
  disk["spels.json"] = [...disk["spels.json"], spel("z-9", "old")];
  disk["scores.json"] = [...disk["scores.json"], [item("z-9")]];
  const plan = planExport(nb(), disk);
  assert.equal(plan.oflds.find((r) => r.ofld === "old").state, "orphan");
  let m = mergeExport(nb(), disk, new Set(["ofld2"]));
  assert.ok(m["spels.json"].some(([id]) => id === "z-9"));
  assert.deepEqual(m["scores.json"].at(-1).map((i) => i.id), ["z-9"], "after the galley's oflds");
  m = mergeExport(nb(), disk, new Set(["ofld2"]), new Set(["old"]));
  assert.ok(!m["spels.json"].some(([id]) => id === "z-9"));
  assert.equal(m["scores.json"].length, 4);
});

test("a score that spans oflds is reported; a generator goes with the score before it", () => {
  const disk = folder();
  disk["spels.json"] = [...disk["spels.json"], ...b];
  disk["scores.json"] = [[item("a-0"), item("d-3")], { generator: "g" }];
  const plan = planExport(nb(), disk);
  assert.deepEqual(plan.spanning, [{ i: 0, oflds: ["ofld1", "ofld2"] }]);
  assert.deepEqual(plan.diskScoreOwners, ["ofld1", "ofld1"], "a score is the ofld of its first spel");
});

test("scoreTable numbers the scores the merge leaves, folder's and notebook's", () => {
  const rows = scoreTable(nb(), folder(), new Set(["ofld2"]));
  assert.deepEqual(rows.map((r) => [r.number, r.ofld, r.origin, r.generator]),
    [[0, "ofld1", "folder", false], [1, "ofld1", "folder", false], [2, "ofld1", "folder", true], [3, "ofld2", "notebook", false]]);
});

test("changed galley: spels differing from spels-raw.json are counted", () => {
  const n = nb();
  n.spels = n.spels.map(([id, s]) => [id, id === "a-0" ? { ...s, string: "A" } : s]);
  const plan = planExport(n, folder());
  assert.equal(plan.oflds[0].state, "edited, changed");
  assert.equal(plan.oflds[0].changed, 1);
});

test("changed galley: measuring noise (the last decimal) is not a change", () => {
  const n = nb();
  n.spels = n.spels.map(([id, s]) => [id, { ...s, leftvw: s.leftvw + 0.001, heightvw: 7.5 }]);
  const disk = folder();
  disk["spels-raw.json"] = disk["spels-raw.json"].map(([id, s]) => [id, { ...s, heightvw: 7.508 }]);
  const plan = planExport(n, disk);
  assert.equal(plan.oflds[0].changed, 0);
});

test("mergeConfig: add keeps the folder's values and adds missing keys (and font names)", () => {
  const nbConfig = { fadeOut: "ofld", durationScale: 1, charFades: true, fonts: { cursive: { family: "Y" }, mono: "M" } };
  const disk = { fadeOut: "score", durationScale: 1.5, fonts: { cursive: { family: "X" } } };
  assert.deepEqual(mergeConfig(nbConfig, disk, "add"),
    { fadeOut: "score", durationScale: 1.5, fonts: { cursive: { family: "X" }, mono: "M" }, charFades: true });
  assert.deepEqual(mergeConfig(nbConfig, disk, "keep"), disk);
  assert.deepEqual(mergeConfig(nbConfig, disk, "replace"), nbConfig);
  assert.deepEqual(mergeConfig(nbConfig, null, "keep"), nbConfig);
});
