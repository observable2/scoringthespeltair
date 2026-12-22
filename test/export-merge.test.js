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
const { planExport, mergeExport, scoreTable, mergeConfig, alignSpels, remapScore } =
  new Function(`${cell}\nreturn { planExport, mergeExport, scoreTable, mergeConfig, alignSpels, remapScore }`)();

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

// ---- remapping the folder's scores onto changed text ----
// records for a list of words: ids as the notebook makes them (word-position)
const words = (list, ofld = "ofld1", start = 0) => list.map((w, i) => {
  const id = `${w.toLowerCase().replace(/[^a-z]/g, "")}-${start + i}`;
  return [id, { id, index: start + i, string: w, ofld, para: ofld, leftvw: i }];
});

test("alignSpels: punctuation joined to a word goes with it", () => {
  const old = words(["Am", "I", "alone", "?", "I", "seem"]);
  const now = words(["Am", "I", "alone?", "I", "seem"]);
  const a = alignSpels(old, now);
  assert.equal(a.map.get("alone-2"), "alone-2");
  assert.equal(a.map.get("-3"), "alone-2", "the ? goes to alone?");
  assert.equal(a.map.get("i-4"), "i-3", "later ids shift");
  assert.equal(a.map.get("seem-5"), "seem-4");
  assert.deepEqual(a.dropped, []);
  assert.deepEqual(a.fresh, []);
  assert.equal(a.identical, false);
});

test("alignSpels: a reworded spel takes the place of the old one; a deleted one is dropped; an added one is new", () => {
  const old = words(["this", "evening", "I", "can", "see", "the", "cold", "hillside"]);
  const now = words(["this", "evening", "we", "can", "see", "the", "hillside", "tonight"]);
  const a = alignSpels(old, now);
  assert.equal(a.map.get("i-2"), "we-2");
  assert.ok(a.reworded.has("i-2"));
  assert.equal(a.map.get("see-4"), "see-4");
  assert.ok(!a.map.has("cold-6"), "gone");
  assert.deepEqual(a.dropped, ["cold"]);
  assert.deepEqual(a.fresh, ["tonight"]);
  assert.equal(a.map.get("hillside-7"), "hillside-6");
});

test("alignSpels: the same text with shifted ids is identical; the ids follow", () => {
  const old = words(["a", "b", "c"], "ofld2", 10);
  const now = words(["a", "b", "c"], "ofld2", 7);
  const a = alignSpels(old, now);
  assert.equal(a.identical, true);
  assert.deepEqual([...a.map], [["a-10", "a-7"], ["b-11", "b-8"], ["c-12", "c-9"]]);
});

test("alignSpels: a spel that is a chance match is not mapped", () => {
  // "I" would match the i of "this" if the aligner took any match
  const a = alignSpels(words(["x", "I", "y"]), words(["x", "this", "y"]));
  assert.ok(!a.map.has("i-1") || a.reworded.has("i-1"), "only as a reworded spel, between two matched ones");
  const b = alignSpels(words(["I"]), words(["this"]));
  assert.ok(b.reworded.has("i-0"), "a lone spel for a lone spel is a reworded one, not a match");
});

test("remapScore: ids follow; joined and gone items are left out and their time goes to the item before", () => {
  const map = new Map([["a-0", "a-0"], ["q-1", "a-0"], ["b-2", "b-1"]]); // q joined to a; c gone
  const score = [item("a-0", 100), item("b-2", 200), item("q-1", 300), item("c-3", 50), { id: "PAUSE", duration: 10 }, item("b-2", 5)];
  const { score: out, dropped, merged } = remapScore(score, map);
  assert.deepEqual(out.map((i) => [i.id, i.duration]), [["a-0", 100], ["b-1", 200 + 300 + 50], ["PAUSE", 10], ["b-1", 5]]);
  assert.equal(dropped, 1);
  assert.equal(merged, 1);
  assert.deepEqual(remapScore({ generator: "g" }, map).score, { generator: "g" });
  assert.equal(score[0].duration, 100, "the folder's score is not changed");
});

// the folder: ofld1 as "Am I alone ?" with two scores, one edited by hand
const oldWords = words(["Am", "I", "alone", "?"]);
const folderRemap = () => ({
  ...empty(),
  "spels.json": oldWords,
  "spels-raw.json": oldWords,
  "paras.json": [oldWords.map(([id]) => id)],
  "scores.json": [[item("alone-2", 0), item("am-0", 500), item("-3", 700), item("i-1", 40)], [item("i-1", 9)]],
  "scores-timeToRead.json": [oldWords.map(([id]) => item(id, 100))],
  "config.json": { fadeOut: "score" }
});
const newWords = words(["Am", "I", "alone?", "again"]);
const nbRemap = () => ({
  spels: newWords, paras: [newWords.map(([id]) => id)],
  scores: [newWords.map(([id]) => item(id, 300))], linear: [newWords.map(([id]) => item(id, 300))],
  onsets: null, withRaw: true
});

test("planExport: an ofld with changed text and scores in the folder can be remapped", () => {
  const plan = planExport(nbRemap(), folderRemap());
  const row = plan.oflds[0];
  assert.equal(row.canRemap, true);
  assert.deepEqual(row.remap, { matched: 4, of: 4, reworded: 0, dropped: 0, fresh: 1, identical: false });
  const same = { ...folder(), "spels.json": a };
  assert.equal(planExport(nb(), same).oflds[0].canRemap, false, "same ids and text: nothing to remap");
});

test("mergeExport: remap takes the notebook's spels and paras and the folder's scores on the new spels", () => {
  const m = mergeExport(nbRemap(), folderRemap(), new Set(), new Set(), new Set(["ofld1"]));
  assert.deepEqual(m["spels.json"], newWords);
  assert.deepEqual(m["paras.json"], [newWords.map(([id]) => id)]);
  assert.deepEqual(m["scores.json"].map((sc) => sc.map((i) => [i.id, i.duration])),
    [[["alone-2", 0], ["am-0", 1200], ["i-1", 40]], [["i-1", 9]]], "the ? joined alone: its time (700) went to the item before; both scores kept");
  assert.deepEqual(m["scores-timeToRead.json"], [newWords.map(([id]) => item(id, 300))], "the linear score is the notebook's");
  const rows = scoreTable(nbRemap(), folderRemap(), new Set(), new Set(), new Set(["ofld1"]));
  assert.deepEqual(rows.map((r) => [r.number, r.origin, r.items]), [[0, "remapped", 3], [1, "remapped", 1]]);
});

test("mergeExport: remap with the text the same carries the folder's hand edits to the spels", () => {
  const same = (start) => words(["a", "b", "c"], "ofld1", start);
  const disk = { ...empty(), "spels.json": same(5).map(([id, s], i) => [id, i === 1 ? { ...s, leftvw: 9.5 } : s]), "spels-raw.json": same(5),
    "scores.json": [[item("a-5"), item("b-6", 7), item("c-7")]], "paras.json": [["a-5", "b-6", "c-7"]] };
  const n = { spels: same(2), paras: [["a-2", "b-3", "c-4"]], scores: [same(2).map(([id]) => item(id))], linear: [], onsets: null, withRaw: true };
  const m = mergeExport(n, disk, new Set(), new Set(), new Set(["ofld1"]));
  assert.deepEqual(m["spels.json"].map(([id, s]) => [id, s.leftvw]), [["a-2", 0], ["b-3", 9.5], ["c-4", 2]], "the nudged spel keeps its position, under its new id");
  assert.deepEqual(m["spels-raw.json"], same(2), "the raw copy is the notebook's");
  assert.deepEqual(m["scores.json"][0].map((i) => [i.id, i.duration]), [["a-2", 100], ["b-3", 7], ["c-4", 100]]);
});

test("ids in the notebook's own lists belong to the notebook's ofld, even if the folder has the id in another", () => {
  // folder: "x-1" is in ofld1; the notebook now has "x-1" in ofld2
  const disk = { ...empty(), "spels.json": [spel("x-1", "ofld1")], "scores.json": [[item("x-1")]], "paras.json": [["x-1"]] };
  const n = { spels: [spel("y-0", "ofld1"), spel("x-1", "ofld2")], paras: [["y-0"], ["x-1"]],
    scores: [[item("y-0")], [item("x-1")]], linear: [[item("y-0")], [item("x-1")]], onsets: null, withRaw: false };
  const plan = planExport(n, disk);
  assert.deepEqual(plan.nbScoreOwners, ["ofld1", "ofld2"]);
});
