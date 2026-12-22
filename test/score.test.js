// score.js helpers: scoreFromTimings, toggleItems, pauseItem,
// resolveScore
import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreFromTimings, toggleItems, pauseItem, resolveScore, sumDurations, sumPauses, durationOf, readingTimes } from "../score.js";

test("scoreFromTimings: start-to-next-start in ms, the last word its own length, plus extraMs", () => {
  const timings = [
    { start: 2.5, end: 2.93, word: "low" },
    { start: 3.0, end: 3.63, word: "cloud" },
    { start: 4.73, end: 5.44, word: "nameless" },
  ];
  assert.deepEqual(scoreFromTimings(timings), [
    { id: "low", duration: 500 }, { id: "cloud", duration: 1730 }, { id: "nameless", duration: 710 },
  ]);
  assert.deepEqual(scoreFromTimings(timings, { ids: ["a", "b", "c"], extraMs: 200 }), [
    { id: "a", duration: 700 }, { id: "b", duration: 1930 }, { id: "c", duration: 910 },
  ]);
});

test("scoreFromTimings: mistakes are named", () => {
  assert.throws(() => scoreFromTimings([{ start: 0, end: 1 }], { ids: ["a", "b"] }), /1 timings but 2 ids/);
  assert.throws(() => scoreFromTimings([{ start: 0, end: 1 }]), /no id/);
});

test("toggleItems and pauseItem", () => {
  assert.deepEqual(toggleItems([{ id: "a", duration: 300 }, { id: "b", duration: 50 }]), [{ id: "a", duration: 0 }, { id: "b", duration: 0 }]);
  assert.deepEqual(pauseItem(100), { id: "PAUSE", duration: 100 });
  // wraps to the PAUSE
  assert.equal(sumDurations([pauseItem(5), { id: "a", duration: 7 }], 1, 1, { skipPauses: true }), 0);
});

test("resolveScore: an array is returned as it is; a name or { generator, args } is generated", () => {
  const arr = [{ id: "a", duration: 1 }];
  assert.equal(resolveScore(arr), arr);
  const seen = [];
  const generators = {
    g: (ctx, ...args) => { seen.push({ ctx, args }); return [{ id: ctx.spels.get("x").string, duration: 2 }]; },
  };
  const context = { spels: new Map([["x", { string: "x" }]]), scoreNum: 4 };
  assert.deepEqual(resolveScore("g", context, generators), [{ id: "x", duration: 2 }]);
  assert.deepEqual(resolveScore({ generator: "g", args: [1, true] }, context, generators), [{ id: "x", duration: 2 }]);
  assert.deepEqual(seen[0].args, []);
  assert.deepEqual(seen[1].args, [1, true]);
  assert.deepEqual(seen[1].ctx.args, [1, true]);
  assert.equal(seen[1].ctx.scoreNum, 4);
});

test("resolveScore: unknown generators and bad results are named", () => {
  assert.throws(() => resolveScore("nope", { scoreNum: 3 }, {}), /score 3 names the generator "nope"/);
  assert.throws(() => resolveScore(42, { scoreNum: 1 }), /neither an array of items nor a generator name/);
  assert.throws(() => resolveScore("g", {}, { g: () => "not a score" }), /must return an array/);
});

test("readingTimes / fadeDelay: fade-outs run on reading time, not on the line breaks in pauses, at the score's own pace", async () => {
  const { readingTimes, fadeDelay } = await import("../score.js");
  const { spelTime } = await import("../timetoread.js");
  const read = spelTime("aa", "", 1, { whitespace: "respect" });
  const at = (id, topvw) => [id, { string: id + id, para: "p", clmn: "l", ofld: "o", topvw, heightvw: 5 }];
  // a b / c d: b ends line 1, d ends the score
  const spels = new Map([at("a", 0), at("b", 0), at("c", 5), at("d", 5)]);
  // linear score: b's duration carries a 1000 ms line break
  const linear = [{ id: "a", duration: read }, { id: "b", duration: read + 1000 }, { id: "c", duration: read }, { id: "d", duration: read }];
  assert.deepEqual(readingTimes(linear, spels), [read, read, read, read]);
  assert.equal(fadeDelay(readingTimes(linear, spels), 0, 2), 3 * read);
  // recorded at half the estimated pace: mid-line durations are used as
  // they are, line ends are scaled
  const slow = [{ id: "a", duration: 2 * read }, { id: "b", duration: 3000 }, { id: "c", duration: 2 * read }, { id: "d", duration: 9999 }];
  assert.deepEqual(readingTimes(slow, spels), [2 * read, 2 * read, 2 * read, 2 * read]);
  const withPause = [linear[0], pauseItem(500), ...linear.slice(1)];
  assert.equal(readingTimes(withPause, spels)[1], 0);
  // wraps
  assert.equal(fadeDelay(readingTimes(linear, spels), 3, 1), 2 * read);
  // unknown spel: its duration
  assert.deepEqual(readingTimes([{ id: "x", duration: 70 }], spels), [70]);
});

test("a score item's `pause` (the former name) is read as its duration", () => {
  assert.equal(durationOf({ id: "a", pause: 7 }), 7);
  assert.equal(durationOf({ id: "a", duration: 9 }), 9);
  // duration wins, even at 0
  assert.equal(durationOf({ id: "a", duration: 0, pause: 5 }), 0);
  assert.equal(sumDurations([{ id: "a", pause: 3 }, { id: "b", duration: 4 }], 0, 2), 7);
  assert.equal(sumPauses, sumDurations);
  const spels = new Map([["a", { string: "a" }]]);
  assert.deepEqual(readingTimes([{ id: "x", pause: 70 }], spels), [70]);
  assert.deepEqual(readingTimes([{ id: "x", duration: 70 }], spels), [70]);
});

test("resolveFade: fadeOut and fadeStyle, the score's first; without fadeOut it is read from fadeWords as before", async () => {
  const { resolveFade } = await import("../score.js");
  assert.deepEqual(resolveFade({ fadeOut: "ofld" }), { out: "ofld", style: "together", legacy: false });
  assert.deepEqual(resolveFade({ fadeOut: "ofld", fadeStyle: "sequence" }, { fadeOut: "score", fadeStyle: "together" }), { out: "score", style: "together", legacy: false });
  assert.deepEqual(resolveFade({ fadeWords: 5 }), { out: "window", style: "together", legacy: true });
  assert.equal(resolveFade({ fadeWords: 0 }).out, "field");
  assert.equal(resolveFade({ fadeWords: -1 }).out, "scored");
  // a config with no fadeWords at all fades nothing, as before
  assert.equal(resolveFade({}).out, "window");
});

test("fadeOptions: the score's settings first, then the config, then the defaults", async () => {
  const { fadeOptions } = await import("../score.js");
  assert.deepEqual(fadeOptions({}), { order: "shown", staggerMs: undefined, holdMs: 0, overlapMs: undefined, reveal: "sequence" });
  assert.deepEqual(fadeOptions({ fadeOrder: "reverse", holdMs: 100, overlapMs: 0 }, { holdMs: 5, revealStyle: "together", fadeStaggerMs: 30 }),
    { order: "reverse", staggerMs: 30, holdMs: 5, overlapMs: 0, reveal: "together" });
});

test("playOrder: the scores from the first score of startField to the last; the ones before it are skipped", async () => {
  const { playOrder } = await import("../score.js");
  const spels = new Map([["a", { ofld: "ofld1" }], ["b", { ofld: "ofld1" }], ["c", { ofld: "ofld2" }], ["d", { ofld: "ofld10" }], ["x", {}]]);
  const sc = (id) => [{ id, duration: 1 }];
  // a generator first, then two scores of ofld1, one of ofld2, two of ofld10
  const scores = ["gen", sc("a"), sc("b"), sc("c"), sc("d"), sc("d")];
  const warns = [];
  const order = (startField) => playOrder({ scores, spels, startField, warn: (m) => warns.push(m) });
  assert.deepEqual(order(0), [0, 1, 2, 3, 4, 5], "the default: the first score, even a generator");
  assert.deepEqual(order(undefined), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(order(1), [3, 4, 5], "the second ofld (counted from 0, in the order of the scores)");
  assert.deepEqual(order(2), [4, 5]);
  assert.deepEqual(order("ofld2"), [3, 4, 5], "by name");
  assert.deepEqual(order("ofld1"), [1, 2, 3, 4, 5], "the first score of an ofld, past the generator");
  assert.deepEqual(warns, []);
  assert.deepEqual(order(3), [0, 1, 2, 3, 4, 5], "no fourth ofld: the first score");
  assert.deepEqual(order("ofld7"), [0, 1, 2, 3, 4, 5]);
  assert.equal(warns.length, 2);
  assert.match(warns[0], /startField 3 is not an ofld of the scores \(ofld1, ofld2, ofld10\)/);
  assert.deepEqual(playOrder({ scores: [sc("x"), sc("x")], spels, startField: 1, warn: (m) => warns.push(m) }), [0, 1], "spels with no ofld");
  assert.match(warns[2], /none of the spels has an ofld/);
  assert.deepEqual(playOrder({ scores: [], spels, startField: 1 }), []);
  assert.deepEqual(playOrder({ scores: [sc("a")], spels, startField: 0 }), [0]);
});
