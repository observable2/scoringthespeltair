import { mod } from "./math.js";
import { spelTime } from "./timetoread.js";

// The duration of a score item, in ms: the time it holds before the
// next item. A score item is { id, duration }. Scores made before the
// rename call it `pause`, which is still read, so they play unchanged
// (scripts/migrate-scores-to-duration.js renames it in a scores.json).
const durationOf = (item) => item.duration ?? item.pause;

// Sums the durations of the n score items after idx (wrapping around
// the score); with skipPauses, "PAUSE" items contribute nothing.
function sumDurations(score, idx, n, { skipPauses = false } = {}) {
  let total = 0;
  for (let i = 0; i < n; ++i) {
    const item = score[mod(idx + i + 1, score.length)];
    if (!(skipPauses && item.id === "PAUSE")) total += durationOf(item);
  }
  return total;
}
const sumPauses = sumDurations; // the former name

// Reading times for fading out: for each item of a score, how long it
// takes to read, WITHOUT the end-of-unit time its duration may carry
// (the whitespace after a line's last spel: a line break ...). That
// time belongs before the next unit is faded IN, not to when words fade
// OUT.
//  - A spel in the middle of a line (the next item is a spel on the
//    same line, by `topvw`, para, clmn and ofld) has no such
//    whitespace: its duration IS its reading time, as scored or
//    recorded.
//  - A spel that ends a line (or the score, or has no recorded
//    position) is estimated (`spelTime` of its string, no gap) and
//    scaled by this score's pace: the sum of its mid-line durations
//    over the sum of their estimates. A linear score (durations from
//    spelTime) has pace 1; a score timed from a recording has the pace
//    of that recording.
//  - "PAUSE" and "AUTOFADE" items are not spels and read in 0. A spel
//    not in `spels` reads in its duration.
const fadeReadOptions = { whitespace: "respect" };
function readingTimes(score, spels) {
  const isSpel = (item) => item.id !== "PAUSE" && item.id !== "AUTOFADE";
  const info = (item) => (isSpel(item) ? spels?.get(item.id) : undefined);
  const estimate = (spel) => spelTime(spel.string, "", 1, fadeReadOptions);
  const sameLine = (a, b) => a && b && a.topvw !== undefined && b.topvw !== undefined
    && a.para === b.para && a.clmn === b.clmn && a.ofld === b.ofld
    && Math.abs(a.topvw - b.topvw) < 0.5 * (a.heightvw ?? 1);
  let recorded = 0, estimated = 0;
  const midLine = score.map((item, i) => {
    const here = info(item);
    const next = score[i + 1];
    const mid = here?.string !== undefined && durationOf(item) > 0 && next && isSpel(next) && sameLine(here, info(next));
    if (mid) { recorded += durationOf(item); estimated += estimate(here); }
    return mid;
  });
  const pace = estimated > 0 ? recorded / estimated : 1;
  return score.map((item, i) => {
    if (!isSpel(item)) return 0;
    const here = info(item);
    if (here?.string === undefined) return durationOf(item);
    return midLine[i] ? durationOf(item) : Math.round(estimate(here) * pace);
  });
}

// How long after a spel appears it fades out, when it fades n spels
// later (ms, before durationScale): the reading times (see
// readingTimes) of the spel and the n after it, wrapping around.
const fadeDelay = (times, idx, n) => {
  let total = times[idx];
  for (let i = 0; i < n; ++i) total += times[mod(idx + i + 1, times.length)];
  return total;
};

// A score item that shows nothing and waits `ms`:
// { id: "PAUSE", duration: ms }. A whole score may be one such item (a
// breath between two scores).
const pauseItem = (ms) => ({ id: "PAUSE", duration: ms });

// The same spels again, each with no duration. Played after (or as) a
// score, they toggle every one of those spels at once: the way to fade
// what a score has shown, or to show a whole verse in one go. `items`
// are score items; only their ids are used.
const toggleItems = (items) => items.map(({ id }) => ({ id, duration: 0 }));

// A score from recorded timings: one item per spel, its duration the
// time from the start of that word to the start of the next (the last
// word: its own length), plus `extraMs` to every duration.
//   timings  [{ start, end, word? }, ...] in SECONDS, as a forced
//            aligner or a hand-timed reading gives them; converted to
//            milliseconds here
//   ids      the spel ids, in the same order (without them each
//            timing's `word` is the id)
//   extraMs  added to every duration (default 0): a reader who is
//            slower than the recording
function scoreFromTimings(timings, { ids, extraMs = 0 } = {}) {
  if (ids && ids.length !== timings.length)
    throw new Error(`scoringthespeltair: scoreFromTimings has ${timings.length} timings but ${ids.length} ids`);
  return timings.map((t, i) => {
    const id = ids ? ids[i] : t.word;
    if (id === undefined) throw new Error(`scoringthespeltair: scoreFromTimings: timing ${i} has no id (give ids, or a word in each timing)`);
    const next = timings[i + 1];
    const seconds = next ? next.start - t.start : t.end - t.start;
    return { id, duration: Math.round(seconds * 1000) + extraMs };
  });
}

// A score of scores.json is an array of { id, duration } items. It may
// instead NAME a generator, so that a piece can make a new,
// quasi-random score each time it comes round (a score is JSON; code is
// not):
//   "name"                          the generator called `name`
//   { generator: "name", args: [] } the same, with arguments
// `generators` is the page's own { name: function } (play's
// `options.generators`). A generator is called as
// generator(context, ...args), with context { spels, paras, scores,
// config, scoreNum, args }, and returns a score (an array of items). An
// array is returned as it is.
function resolveScore(entry, context = {}, generators = {}) {
  if (Array.isArray(entry)) return entry;
  const isName = typeof entry === "string";
  const name = isName ? entry : entry?.generator;
  const args = isName ? [] : entry?.args ?? [];
  if (typeof name !== "string")
    throw new Error(`scoringthespeltair: score ${context.scoreNum ?? "?"} is neither an array of items nor a generator name`);
  const generate = generators[name];
  if (typeof generate !== "function")
    throw new Error(`scoringthespeltair: score ${context.scoreNum ?? "?"} names the generator "${name}", which play() was not given (options.generators)`);
  const score = generate({ ...context, args }, ...args);
  if (!Array.isArray(score))
    throw new Error(`scoringthespeltair: the generator "${name}" must return an array of score items`);
  return score;
}

// The settings that refine a fade-out of a whole score / ofld / cycle:
// the score's own first, then the config (README, "Fading out"). Times
// are ms, before durationScale:
//   fadeOrder     "shown" (as they appeared), "reverse", "random": the
//                 order of a "sequence" fade
//   fadeStaggerMs a fixed step between spels of a "sequence" fade, in
//                 place of each item's duration
//   holdMs        the least time the whole unit stays showing, from
//                 when its last spel appeared, before it fades
//   overlapMs     the next score starts this long after the fade
//                 begins, whatever is left of it fading on (undefined:
//                 the fade is over, plus clearPauseMs, first)
//   revealStyle   "sequence" (default: the items appear one by one) or
//                 "together" (all the score's spels at once, then its
//                 durations are waited out)
function fadeOptions(config, settings = {}) {
  const pick = (k, d) => settings[k] ?? config[k] ?? d;
  return { order: pick("fadeOrder", "shown"), staggerMs: pick("fadeStaggerMs"), holdMs: pick("holdMs", 0),
    overlapMs: pick("overlapMs"), reveal: pick("revealStyle", "sequence") };
}

// The ofld a score is in: the ofld of the first spel it names. A score
// that names none (a generator, only PAUSEs) and a spel with no recorded
// ofld give undefined.
const ofldOfScore = (score, spels) => {
  if (!Array.isArray(score)) return undefined;
  for (const item of score) {
    const spel = typeof item?.id === "string" ? spels?.get(item.id) : undefined;
    if (spel) return spel.ofld;
  }
  return undefined;
};

// Does the score sNum end a field (an ofld)? Yes when the score played
// next is in another ofld. `next` is that score's number; without it,
// the next in the array, round to the first after the last: the cycle
// goes round, and its last score ends a field if the first score of the
// next cycle is in another ofld. A
// score's ofld is that of the first spel it names, so a generated score
// (it names none) and spels without a recorded `ofld` never end a field.
const scoreEndsField = (sNum, { scores, spels, next }) => {
  const n = scores?.length ?? 0;
  const here = ofldOfScore(scores?.[sNum], spels), there = ofldOfScore(scores?.[next === undefined ? (sNum + 1) % n : next], spels);
  return here !== undefined && there !== undefined && here !== there;
};

// Does the score sNum end a paragraph? Yes when the last spel it names
// is the last spel of a para in `paras`. (A para is an optional unit: a
// score is not tied to one. It matters only to a config with an
// interParaMs, the regular gap after such a unit.) A generated score
// names no spel, so it never ends one.
const scoreEndsPara = (sNum, { scores, paras }) => {
  const score = scores?.[sNum];
  if (!Array.isArray(score)) return false;
  const last = score.map((it) => it?.id).filter((id) => typeof id === "string" && id !== "PAUSE" && id !== "AUTOFADE").pop();
  return last !== undefined && (paras ?? []).some((para) => para?.[para.length - 1] === last);
};

// The scores a cycle plays, in order, as score numbers: from the first
// score of the field `startField` names to the last. The scores before it
// are skipped, in every cycle (a debugging aid: go to the ofld you are
// working on; the README, "Where a cycle starts"). startField is
//   0 (the default)  the first score: all of them
//   n > 0            the first score in the n-th ofld (counted from 0,
//                    in the order the scores come to them)
//   "ofld3"          the first score in the ofld of that name
// A field that is not there (a typo, an n past the last ofld, spels
// with no recorded `ofld`) starts at the first score, and `warn` says
// so (not for the default 0).
function playOrder({ scores, spels, startField = 0, warn }) {
  const n = scores?.length ?? 0;
  let start = 0;
  if (startField !== 0 && startField !== undefined && startField !== null) {
    const ofldOf = (i) => ofldOfScore(scores[i], spels);
    const fields = [];
    for (let i = 0; i < n; i++) { const f = ofldOf(i); if (f !== undefined && !fields.includes(f)) fields.push(f); }
    const wanted = typeof startField === "number" ? fields[startField] : startField;
    const found = wanted === undefined ? -1 : scores.findIndex((_, i) => ofldOf(i) === wanted);
    if (found >= 0) start = found;
    else warn?.(`scoringthespeltair: startField ${JSON.stringify(startField)} is not an ofld of the scores (${fields.length ? fields.join(", ") : "none of the spels has an ofld"}); starting at the first score`);
  }
  return Array.from({ length: n - start }, (_, i) => start + i);
}

// The gap after a score, in ms (before durationScale). A score that
// ends a field (the score played next is in another ofld,
// scoreEndsField) uses interFieldMs in place of interScoreMs; failing
// that, one that ends a paragraph (scoreEndsPara) uses interParaMs,
// if there is one: the field outranks the paragraph. The score's own
// settings come first, then the config:
//   field:  settings.interFieldMs ?? settings.interScoreMs ??
//           config.interFieldMs ?? config.interScoreMs
//   para:   settings.interParaMs ?? settings.interScoreMs ??
//           config.interParaMs ?? config.interScoreMs
// A config without interFieldMs / interParaMs (a legacy one) therefore
// gives interScoreMs as always. interCycleMs follows the cycle's last
// score's gap (cycleGap).
function scoreGap(sNum, { config, settings = {}, spels, scores, paras, next }) {
  if (scoreEndsField(sNum, { scores, spels, next })) return settings.interFieldMs ?? settings.interScoreMs ?? config.interFieldMs ?? config.interScoreMs;
  if (scoreEndsPara(sNum, { scores, paras })) return settings.interParaMs ?? settings.interScoreMs ?? config.interParaMs ?? config.interScoreMs;
  return settings.interScoreMs ?? config.interScoreMs;
}

// What fades the spels out, and how (README, "Fading"). The score's
// own settings come first, then the config:
//   fadeOut   "window"  each spel fades fadeWords spels after it
//                       (n = config.fadeWords)
//             "scored"  the engine never fades: the score's own items
//                       do (toggleItems)
//             "score"   a score's spels fade after its last item and
//                       its gap (interScoreMs ...)
//             "ofld"    an ofld's spels fade after the score that ends
//                       it and its gap (interFieldMs)
//             "cycle"   the cycle's spels fade after its last score and
//                       its gap
//   fadeStyle "together" (default) all at once; "sequence": in the
//             order shown, each after its item's duration
// (fadeOptions, above, refines "score" / "ofld" / "cycle".)
// A config without fadeOut is read from fadeWords: n > 0 "window"; 0
// "field", the old wipe of the whole #field after each score (kept for
// old projects); -1 "scored"; any other value is "window", which fades
// nothing without a positive fadeWords. `legacy` is true then.
const FADE_OUTS = ["window", "scored", "score", "ofld", "cycle"];
function resolveFade(config, settings = {}) {
  const style = settings.fadeStyle ?? config.fadeStyle ?? "together";
  const out = settings.fadeOut ?? config.fadeOut;
  if (FADE_OUTS.includes(out)) return { out, style, legacy: false };
  if (out !== undefined) console.warn(`scoringthespeltair: fadeOut "${out}" is not one of ${FADE_OUTS.join(", ")}; reading fadeWords instead`);
  const n = config.fadeWords;
  return { out: n === 0 ? "field" : n === -1 ? "scored" : "window", style, legacy: true };
}

// The gap at the end of a cycle (before durationScale): the last score
// of the cycle may override it. It comes after the score's own gap.
const cycleGap = ({ config, settings = {} }) => settings.interCycleMs ?? config.interCycleMs;

export { scoreGap, scoreEndsField, scoreEndsPara, ofldOfScore, playOrder, resolveFade, fadeOptions, cycleGap, durationOf, sumDurations, sumPauses, fadeDelay, readingTimes, pauseItem, toggleItems, scoreFromTimings, resolveScore };
