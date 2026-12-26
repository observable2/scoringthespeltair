// Configuration for scoringthespeltair: see the README, "Configuration"
//
// Two things are exported from here:
//
//   createConfig(overrides)  the current way: the engine's defaults
//                            (`configSchema`), your overrides, legacy
//                            names mapped to current ones, mistakes
//                            warned about.
//   defaultConfig            the LEGACY defaults, unchanged, so that
//                            projects that spread it
//                            (`{ ...defaultConfig, ... }`) play as
//                            before. New projects: use createConfig.
//
// Times are in milliseconds (keys end in Ms); lengths ending in Vw are
// in vw.

// --- the schema: the one place where every setting is defined ---
// scope:  "measure"  changes the positions measured in the notebook, so
//                    notebook and player must agree (it is exported
//                    with the data as `measuredWith`, and the player
//                    checks it)
//         "play"     read by the engine while the piece plays
//         "page"     applied by the page (CSS/layout); the engine only
//                    carries the default
const configSchema = {
  // --- play: what the engine does
  running: {
    default: true, scope: "play",
    doc: "false stops play() (handy while debugging)",
  },
  startField: {
    default: 0, scope: "play",
    doc: "the field (ofld) where each cycle starts, skipping the "
      + "scores before it: 0, the first score (all are played); "
      + "n, the first score in the n-th ofld (from 0); or an "
      + "ofld's name (\"ofld3\"). For debugging",
  },
  scoreSettings: {
    default: undefined, scope: "play",
    doc: "array by score number of per-score values: "
      + "durationScale, the gaps (inter*Ms), clearPauseMs, "
      + "effect, shuffle, the fade settings and the fade times. "
      + "Built by expandScoreSettings",
  },
  fadeOut: {
    default: undefined, scope: "play",
    doc: "what fades the spels out: \"window\" (fadeWords spels "
      + "show at once; the oldest fades as the next appears), \"scored\" (the score's own "
      + "items do it), \"score\" / \"ofld\" / \"cycle\" (that unit's "
      + "spels fade after its last score and gap). Absent: read "
      + "from fadeWords (n > 0 window; 0 wipes the field after "
      + "each score; -1 scored). Overridable per score",
  },
  fadeStyle: {
    default: "together", scope: "play",
    doc: "with fadeOut score / ofld / cycle: \"together\" fades "
      + "all the spels at once; \"sequence\" one after another, "
      + "each after its item's duration. Overridable per score",
  },
  fadeOrder: {
    default: "shown", scope: "play",
    doc: "order of a \"sequence\" fade: \"shown\" (as they "
      + "appeared), \"reverse\", \"random\". Overridable per score",
  },
  fadeStaggerMs: {
    default: undefined, scope: "play",
    doc: "a fixed step between the spels of a \"sequence\" fade, "
      + "in place of each item's duration. Overridable per "
      + "score",
  },
  holdMs: {
    default: 0, scope: "play",
    doc: "with fadeOut score / ofld / cycle: the least time the "
      + "whole unit stays showing, from when its last spel "
      + "appeared, before it fades. Overridable per score",
  },
  overlapMs: {
    default: undefined, scope: "play",
    doc: "with fadeOut score / ofld / cycle: the next score "
      + "starts this long after the fade begins (a cross-fade); "
      + "absent: it waits for the fade to end, then "
      + "clearPauseMs. Overridable per score",
  },
  revealStyle: {
    default: "sequence", scope: "play",
    doc: "with fadeOut score / ofld / cycle: \"sequence\" shows "
      + "the items one by one; \"together\" shows all the score's "
      + "spels at once, then waits out the item durations. "
      + "Overridable per score",
  },
  fadeWords: {
    default: 5, scope: "play",
    doc: "with fadeOut \"window\": this many spels show at once; the "
      + "oldest fades as the next appears (a score with fewer spels "
      + "shows all of them first, then they fade in turn). Legacy (no fadeOut): 0 wipes the field after "
      + "each score; -1 leaves fading to the scores",
  },
  paraFadeWords: {
    default: undefined, scope: "play",
    doc: "array, one fadeWords value per score, by score number "
      + "(overrides fadeWords; the name dates from when a score "
      + "was a paragraph)",
  },
  charFades: {
    default: true, scope: "play",
    doc: "true: spels are revealed character by character; "
      + "false: whole spels fade",
  },
  charIntervalMs: {
    default: 80, scope: "play",
    doc: "delay between characters when charFades",
  },
  durationScale: {
    default: 1, scope: "play",
    doc: "multiplier on item durations, fade delays, gaps and "
      + "the per-character delay (2: twice as long; 0: at "
      + "once); not on the CSS fade times (fadeMs ...). "
      + "Overridable per score",
  },
  interScoreMs: {
    default: 3000, scope: "play",
    doc: "gap after each score (interFieldMs / interParaMs "
      + "replace it when the score ends a field / paragraph). "
      + "Overridable per score",
  },
  interFieldMs: {
    default: 3000, scope: "play",
    doc: "gap after a score that ends a field (ofld), in place "
      + "of interScoreMs: the score played next is in another "
      + "ofld (a generated score, or spels recorded without their "
      + "ofld, never end one). A config without it (legacy) uses "
      + "interScoreMs. Overridable per score",
  },
  interParaMs: {
    default: undefined, scope: "play",
    doc: "gap after a score whose last spel ends a paragraph "
      + "(paras.json), in place of interScoreMs; the end of a "
      + "field outranks it. Paragraphs are an optional unit: "
      + "without this, they make no gap. Overridable per score",
  },
  interCycleMs: {
    default: 3000, scope: "play",
    doc: "gap before the first score and at the end of each "
      + "cycle (after the last score's own gap). The last score "
      + "may override it",
  },
  creditsPauseMs: {
    default: 0, scope: "play",
    doc: "how long #byline is shown at the end of each cycle (0: "
      + "not shown)",
  },
  fieldFadeMs: {
    default: 2500, scope: "play",
    doc: "how long the whole field takes to fade (the legacy "
      + "fadeWords 0 wipe); play() waits this long plus 250 ms. "
      + "Also the field's CSS transition (typeCss)",
  },
  clearPauseMs: {
    default: 1300, scope: "play",
    doc: "dark time after a whole unit fades out (fadeOut score "
      + "/ ofld / cycle, or the legacy wipe), before the next "
      + "score starts. A config without it (legacy) keeps 500. "
      + "Overridable per score",
  },
  PRODUCTION: {
    default: false, scope: "play",
    doc: "true: no console logging from play()",
  },
  fonts: {
    default: undefined, scope: "play",
    doc: "the table of the galley's `font` names: { name: family | "
      + "{ family, sizeVw } }. The notebook measures the spels in "
      + "these fonts and exports the table; mount() (spelHtml) "
      + "gives each spel with a `font` its family and size",
  },
  // --- page: applied by the pages through typeCss(config)
  fadeMs: {
    default: 1300, scope: "page",
    doc: "CSS fade time of what fades: a character (charFades) "
      + "or a whole spel. Replaces spelFadeMs and charFadeMs. "
      + "Overridable per score",
  },
  fadeInMs: {
    default: undefined, scope: "page",
    doc: "fade time when a spel / character appears, in place of "
      + "fadeMs. Overridable per score",
  },
  fadeOutMs: {
    default: undefined, scope: "page",
    doc: "fade time when it disappears, in place of fadeMs. "
      + "Overridable per score",
  },
  // --- measure: the type the spels are measured in, and its layout
  fontFamily: {
    default: "Source Serif 4", scope: "measure",
    doc: "family of the type (the notebook loads it from Google "
      + "Fonts; the player must have the same file)",
  },
  fontWeight: {
    default: 300, scope: "measure",
    doc: "CSS font-weight, 100-900",
  },
  fontSizeVw: {
    default: 3, scope: "measure",
    doc: "font size of the galley and the field, in vw; spel "
      + "positions scale with it",
  },
  lineHeight: {
    default: 1.8, scope: "measure",
    doc: "unitless line height",
  },
  opsz: {
    default: 14, scope: "measure",
    doc: "optical-size axis, fixed so that the type does not "
      + "change with the window width; null leaves it to the "
      + "browser",
  },
  ligatures: {
    default: "no-common-ligatures", scope: "measure",
    doc: "CSS font-variant-ligatures",
  },
  clmnRight: {
    default: 0, scope: "measure",
    doc: "vw added to the left of every spel in a clmn named "
      + "\"right\"",
  },
};

// Old names for current keys: createConfig() and play() accept both.
// Move to the new names when you next touch a project's config; the
// old ones will keep working through 1.x.
const configAliases = {
  slower: "durationScale", // (also inside each scoreSettings entry)
};
// Keys that did nothing: still accepted, but warned about, and dropped.
const configRetired = {
  startPara: "chose a paragraph, and play() never used it to choose a score; startField (an ofld) is where a cycle starts, skipping the scores before it",
  startingPoint: "was the old name of startPara; startField (an ofld) is where a cycle starts",
  cycleScores: "is gone: a cycle always plays every score in order",
  numParas: "was never read by the engine (the number of paragraphs is paras.length)",
  scoredPauseMs: "was never read by the engine",
};
// spelFadeMs and charFadeMs are the old names of fadeMs (which one
// applied depended on charFades): normalizeConfig converts them, in
// each score's settings too
const legacyFadeKeys = ["spelFadeMs", "charFadeMs"];
const legacyTimeKeys = ["charInterval", "interCycle", "interScore", "scoredPause", "creditsPause"];

// the defaults, from the schema
const defaults = Object.freeze(Object.fromEntries(
  Object.entries(configSchema).filter(([, d]) => d.default !== undefined).map(([k, d]) => [k, d.default])));

// The fade times in `o` (a config, or one score's settings), in ms:
// { inMs, outMs }, each undefined if `o` says nothing. The old
// spelFadeMs / charFadeMs count as fadeMs: charFadeMs when characters
// fade (charFades, the default), spelFadeMs when whole spels do.
function fadeTimes(o = {}, charFades = true) {
  const old = charFades ? (o.charFadeMs ?? o.spelFadeMs) : (o.spelFadeMs ?? o.charFadeMs);
  const f = o.fadeMs ?? old;
  return { inMs: o.fadeInMs ?? f, outMs: o.fadeOutMs ?? f };
}

// Maps legacy names to current ones, leaving everything else alone (no
// defaults are added). A key given under both names keeps the current
// one. play() applies this itself, so a config that never went through
// createConfig still works.
function normalizeConfig(config) {
  const out = { ...config };
  for (const [old, now] of Object.entries(configAliases)) {
    if (old in out) {
      if (!(now in out)) out[now] = out[old];
      delete out[old];
    }
  }
  for (const k of Object.keys(configRetired)) delete out[k];
  // spelFadeMs / charFadeMs become fadeMs (which one depends on
  // charFades); the current name wins
  const charFades = out.charFades ?? defaults.charFades;
  const oldFade = (o) => {
    if (!legacyFadeKeys.some((k) => k in o)) return o;
    const { spelFadeMs, charFadeMs, ...rest } = o;
    const v = fadeTimes({ spelFadeMs, charFadeMs }, charFades).inMs;
    return "fadeMs" in rest || v === undefined ? rest : { ...rest, fadeMs: v };
  };
  Object.assign(out, oldFade(out));
  for (const k of legacyFadeKeys) delete out[k];
  // the aliases apply inside each score's settings too
  if (Array.isArray(out.scoreSettings))
    out.scoreSettings = out.scoreSettings.map((e) => {
      if (!e) return e;
      let r = e;
      if ("slower" in r) { const { slower, ...rest } = r; r = { durationScale: slower, ...rest }; }
      return oldFade(r);
    });
  return out;
}

// expandScoreSettings(perScore, n) -> the array that `scoreSettings`
// needs, for a piece of n scores, from an object that names only the
// scores that differ (a notebook's config cell cannot know n, and JSON
// has no holes). The keys, from the least to the most specific (a
// later one adds to an earlier, key by key):
//   "all"            every score
//   "first", "last"  the first / the last score
//   0, 1, 2 ...      that score (from 0); -1, -2 ... count from the end
// A score that none of them names gets null, which play() skips. A key
// that is none of these, or an index outside 0..n-1, throws: a typo
// would otherwise leave the setting off without a word.
function expandScoreSettings(perScore = {}, n) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`scoringthespeltair: expandScoreSettings needs the number of scores, not ${n}`);
  const out = Array.from({ length: n }, () => ({}));
  const put = (i, v, key) => {
    if (i < 0 || i >= n) throw new Error(`scoringthespeltair: scoreSettings key "${key}" is outside the ${n} scores`);
    Object.assign(out[i], v);
  };
  const rank = (k) => (k === "all" ? 0 : k === "first" || k === "last" ? 1 : 2);
  const keys = Object.keys(perScore).sort((a, b) => rank(a) - rank(b));
  for (const k of keys) {
    const v = perScore[k];
    if (k === "all") out.forEach((o) => Object.assign(o, v));
    else if (k === "first") put(0, v, k);
    else if (k === "last") put(n - 1, v, k);
    else if (/^-?\d+$/.test(k)) put(+k < 0 ? n + +k : +k, v, k);
    else throw new Error(`scoringthespeltair: scoreSettings key "${k}" is not "all", "first", "last" or a score number`);
  }
  return out.map((o) => (Object.keys(o).length ? o : null));
}

// createConfig(overrides, { warn }) -> a new, plain object: the
// defaults, then the overrides. Warns (console.warn, or options.warn)
// about retired keys, legacy time keys and keys it does not know (a
// typo would otherwise be ignored silently). Unknown keys are kept, so
// a project may carry its own.
function createConfig(overrides = {}, { warn = console.warn } = {}) {
  for (const [k, why] of Object.entries(configRetired))
    if (k in overrides) warn(`scoringthespeltair: config key ${k} ${why}; remove it`);
  for (const k of legacyTimeKeys)
    if (k in overrides) warn(`scoringthespeltair: config key ${k} is ignored; times are milliseconds with an Ms suffix (e.g. interCycleMs)`);
  const known = new Set([...Object.keys(configSchema), ...Object.keys(configAliases), ...legacyFadeKeys, ...Object.keys(configRetired), ...legacyTimeKeys]);
  const unknown = Object.keys(overrides).filter((k) => !known.has(k));
  if (unknown.length) warn(`scoringthespeltair: unknown config key${unknown.length > 1 ? "s" : ""} ${unknown.join(", ")} (a typo? the project's own keys are kept)`);
  return { ...defaults, ...normalizeConfig(overrides) };
}

// The settings that decide the measured positions, for exporting with
// the spel data and checking against the player's: { fontFamily,
// fontWeight, fontSizeVw, lineHeight, opsz, ligatures, clmnRight }.
function measuredWith(config) {
  const c = { ...defaults, ...config };
  return Object.fromEntries(Object.entries(configSchema).filter(([, d]) => d.scope === "measure").map(([k]) => [k, c[k]]));
}

// Returns a list of differences (strings), empty if `measured` (as
// exported) matches `config`. clmnRight is left out: it is baked into
// the spels' leftvw, and the player does not use it.
function checkMeasuredWith(measured, config) {
  const mine = measuredWith(config);
  return Object.keys(mine)
    .filter((k) => k !== "clmnRight" && k in measured && measured[k] !== mine[k])
    .map((k) => `${k}: the spels were measured at ${measured[k]}, this page uses ${mine[k]}`);
}

// --- legacy ----------------------------------------------------------
// Kept as it was (plus the keys the engine read but did not list) so
// that a project that spreads it plays as before. New projects:
// createConfig.
const defaultConfig = {
  running: true,
  charFades: true,
  charIntervalMs: 80,
  // 0 wipes the field after each score; -1 leaves fading to the scores
  fadeWords: 5,
  // all times are in milliseconds (keys end in Ms)
  creditsPauseMs: 0, // zero for no credits
  interCycleMs: 3000,
  interScoreMs: 3000,
  scoredPauseMs: 1000, // not read by the engine (retired)
  slower: 1.3,
  // set by the pages, not by the engine: the weight of the type the
  // spels are measured and shown in
  fontWeight: 400,
  // listed because the engine reads it
  PRODUCTION: false
};
export { createConfig, expandScoreSettings, normalizeConfig, fadeTimes, measuredWith, checkMeasuredWith, configSchema, configAliases, defaults, defaultConfig };
