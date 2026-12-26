# Scoring template changelog

`nbks/scoring-template.html` is the reference copy of the scoring
notebook. Each project has its own `scoring-<name>.html`, copied from it,
which a maker edits by hand: the galley text, the config, the scores.

## The rule

A new affordance is first needed, and built, in one piece's notebook.
When it is generic:

1. Add it to the template (the machinery cells and the documentation
   cells), and to **every** `scoring-*.html`. Piece-specific things stay
   apart: config values, galley text, header text, the export folder,
   the entries of the `fonts` table.
2. Add an entry below and bump the template's `### Version x.y.z`.
3. Set the stamp in each notebook's header, "made from the Scoring
   Template (version x.y.z)". A partial copy (it has only some of the
   cells) says "the cells it shares with the template are synced to
   version x.y.z".
4. Check, from a project:

   ```
   node ../scoringthespeltair/scripts/check-notebooks.mjs
   ```

   (`--tag vX.Y.Z` compares with the template of a release instead.) It
   matches cells by the names they declare, since Observable Desktop
   renumbers cell ids when it saves, and lists every shared cell whose
   code differs, and any notebook behind the template.

## 1.13.0 (engine 0.21.0)

- **The engine counts the spels of a `"window"` fade** (`fadeWords`): up
  to that many show at once, and the oldest fades as the next one
  appears. Before, it was timed from estimated reading times, which for
  a recorded score gave two or three spels, whatever `fadeWords` said.
  A score with fewer spels than the window shows them all, then they
  fade in turn. A spel named twice in a score leaves the window and does
  not come back. `readingTimes` and `fadeDelay` are removed (nothing
  else used them). The "Fading" documentation cell says so.
- The notebooks load engine v0.21.0 (the `engine` line of the first
  cell); the stamp is 1.13.0. Nothing else in the machinery changed.
- Migrating: bump the engine pin (`package.json`, and the `engine`
  line), and set `fadeWords` to the window you want, now that it is a
  count: a piece that had 5 and looked right with two or three words
  showing will show five. A project not fading by window (`fadeOut` of
  `"score"`, `"ofld"`, `"cycle"`, `"scored"`, or `fadeWords` 0 or -1)
  plays as before.

## 1.12.0 (engine 0.20.0, unchanged)

- **The settings the spels are measured in are an editable table, and
  the export merges only those.** The notebook's own settings are the
  type and the layout (the engine's `measure` scope: `fontFamily`,
  `fontWeight`, `fontSizeVw`, `lineHeight`, `opsz`, `ligatures`,
  `clmnRight`) and the `fonts` table. They are no longer in the code of
  the `config` cell but in a table (the `measureSettings` cell, `view`):
  each value is editable, applies when you leave the field or press
  Enter, shows what `config.json` has and marks (●) what differs. The
  table starts from the project's `config.json` (the engine's defaults
  for what it lacks), so a reload does not lose an edit that was
  exported. The animation (the `play` and `page` scopes: fades, gaps,
  `scoreSettings`, `startField` ...) is edited in `config.json`
  directly.
  - Export, the config: the new default choice, "update its measurement
    settings, add the keys it lacks", puts the notebook's measurement
    settings and `fonts` table into `config.json` and leaves the rest of
    it as it is (`mergeConfig` mode `"measure"`, `measureKeys`, from
    `configSchema`). The old choices stay: only add the keys it lacks,
    keep the folder's, replace it. The table of what differs
    (`configChanges`) now says which measurement settings differ (old →
    new) and which other keys do (the folder's are kept). A save warns when
    the type or layout differ from what the folder's spels were measured
    in (`measured.json`): choose "new text, keep the folder's scores" for
    each ofld to measure it again (hand-edited positions are carried).
  - `perScore` and `expandScoreSettings` are gone from the notebooks: a
    notebook no longer builds `scoreSettings`. Give `scoreSettings` in
    `config.json` an array by score number (`null` for a score without
    settings of its own).
  - `check-notebooks.mjs` treats `"./data/..."` strings as the piece's
    own (the `config.json` the table starts from).
  Moving a project over: **first make sure `config.json` has every
  animation setting the notebook's `config` cell set in code (and its
  `scoreSettings`)**: the notebook no longer sets them. noreaster, luzhai
  and the template were already in step. Then replace the first cell's
  `createConfig` cell by the engine cell, the `measureSettings` cell and
  the short `config` cell (the template's), with the piece's
  `FileAttachment("./data/<name>/config.json")` in the table cell and its
  `spoken`. uchaf keeps its `play` settings in the `config` cell because
  its Export has no merge (it makes the whole `config.json`).

## 1.11.0 (engine 0.20.0, unchanged)

- **The rules between the ofld of the spanned galley are annotated.**
  `addSpansTo` gives each `<hr class="ofld-rule">` a `data-label`: the
  ofld's key (its name in the markup, else `ofld` and its number, as its
  spels get it), with the markup's offset after it if it has one
  (`ofld2 (2, -2 vw)`). The CSS draws it (`.ofld-rule::after`) in small gray
  type at the right, under the line. It takes no room, and, like the rule,
  it is for the maker only: `getSpelArray` measures without it.
  Moving a project over: nothing to do beyond the two cells (`addSpansTo`
  and the `.ofld-rule` CSS); nothing changes in the spels or the export.

## 1.10.0 (engine 0.20.0, unchanged)

- **Markup: an offset for an ofld or a clmn.** After its name, if any, a
  comma and the offset across, in vw, and after a second comma the offset
  down: `<!--@ ofld,2,-2 -->` adds 2 to the `leftvw` and -2 to the `topvw`
  of every spel of the ofld; `<!--@ clmn:right,-2 -->` moves that clmn 2 vw
  left within its ofld, on top of `config.clmnRight`. No spaces; a number
  may be left empty (`ofld,,3`) or followed by `vw`. A spel's ofld and clmn
  offsets add. Only an opening `ofld` or `clmn` takes one; anything else
  throws.
  - `parseMarkup` gives such an entity `dx` and `dy`; `containment` gives
    each spel `shiftx` and `shifty` (the sums). These are not in the spel
    records: the offsets are in `leftvw` and `topvw`.
  - `addSpansTo` applies the offset across when it wraps a spel (as it did
    for `clmnRight`) and the offset down after the clmns are lifted (as
    `position:relative`), so the galley shown, and what `getSpelArray`
    measures, are the offset ones. An ofld's origin stays where its text
    lays out: the offset moves the spels, not 0.
  - Export: an ofld whose spels are measured differently but have the same
    text and ids (an offset added) is now offered **new text, keep the
    folder's scores** ("remap"), so its spels can be updated without losing
    its scores. Hand-edited spel positions are carried and win over the
    offset.
  - Export: choosing **replace by the notebook's** for an ofld whose scores in
    the folder are not among the notebook's (timed by hand, or from a
    performance) now says so in red as soon as it is chosen: how many it
    gives up, and, when no performance is aligned in the page, that the
    notebook's scores are then the linear ones (`replaceLoss`). The page
    forgets an alignment when it is reloaded.
  Moving a project over: nothing to do. A galley with no offsets measures
  as before.

## 1.9.0 (engine 0.20.0, unchanged)

- **Performance: time the spoken spels of a score you made by hand.** Built
  in luzhai, whose recording is English only and whose hand-made scores
  interleave Han characters among the English.
  - `spoken` (the `config` cell, a piece's own setting, default: every spel)
    says which spels are in the recording. A spel that is not spoken is left
    out of the alignment, gets no onset (the editor does not list it, and
    `onsets.json` has no entry for it) and keeps its duration in every score.
  - `performScore` (the merge cell, pure) times one score: the duration of
    each spoken item becomes the time to the next spoken item's onset in
    that score, less the durations of the items between them, never below 0.
    Items that are not spoken, pauses and fades, the order of the score and
    its last spoken item stay as they are. The notebook's own performed
    scores use it too (a linear score has no items between, so the result is
    what it was).
  - Export: an ofld in the folder with scores gets a new choice, **keep the
    folder's scores, time the spoken spels from the performance**. A score
    that plays its spoken spels out of text order (a recombination) is left
    as it is, and the table says so, and says where a duration came out
    below 0. The ofld's onsets are written to `onsets.json`. `mergeExport`
    and `scoreTable` take a sixth argument, the set of such oflds;
    `planExport` rows have `canPerform`.
  - `onsets.json` is no longer written empty when no ofld has onsets.
  Moving a project over: set `spoken` if the recording does not speak
  every spel. Nothing else changes for a project that does not use the
  performance cells.

## 1.8.0 (engine 0.20.0)

- **`startField` replaces `startPara`; `cycleScores` is gone.** A cycle is
  once through the scores; a score is tied to an ofld (that of its first
  spel), not to a paragraph. `startField` is the ofld a cycle starts at
  (`0`, the first score; `n`, the first score of the n-th ofld; `"ofld3"`),
  skipping the scores before it, for debugging. `interParaMs` stays, with no
  default (a para is an optional unit): it is the gap after a score whose
  last spel ends a para, and a field outranks it. The config cell's
  comments, the documentation cell and the one comment in the scores cell
  say so. Nothing else in the notebook's code changes. `config.json`, written
  by the export, has `startField` and no `cycleScores`; `createConfig` warns
  about `startPara`, `startingPoint` and `cycleScores` and drops them.
  Moving a project over: take those three out of its config. A project that
  played one score per paragraph and relied on `interParaMs`'s old default of
  1000 now sets `interParaMs: 1000` itself. Each notebook keeps the CDN
  engine it had until it is moved to 0.20.0, and its playback preview needs
  that engine.

## 1.7.0 (engine 0.18.0)

- **Export: keep the folder's scores when an ofld's text has changed.**
  Each ofld in the folder now has a choice (a menu, in place of the
  tick box): leave the folder's, replace by the notebook's, or, when the
  ofld has scores in the folder and its spels no longer have the same ids
  (text joined to its punctuation, reworded, added, or added before it),
  **new text, keep the folder's scores** ("remap"). A remapped ofld takes
  its spels, paras and linear score from the notebook, and the folder's
  scores (hand edits and all) are put on the new spels:
  - `alignSpels` matches the characters of the old and new spels of the
    ofld in order, so each old spel goes to the new spel that holds its
    text (`alone`, `?` go to `alone?`); old spels left over between two
    matched ones, and as many new ones between the same two, are taken
    as the same words reworded (`I` to `we`) and keep their place and time;
  - `remapScore` maps the ids of a score; an item whose spel is gone, or
    that was joined to a spel the score already has, is left out and its
    time goes to the item before it, so the rest keeps its timing; pauses,
    fades and generators are kept;
  - if the text is the same and only the ids shifted, the folder's hand
    edits to the spels (against `spels-raw.json`) are carried to the new
    records; if the text changed they are not (they stay in the backup);
  - the table says what was found, and lists the spels of the new text
    that no score plays (they would never show: add them by hand).
  New in the merge cell: `alignSpels`, `remapScore`, `remapOfld`;
  `mergeExport` and `scoreTable` take a set of ofld to remap.
- **Fixes.** The notebook's own score and para lists now take their ofld
  from the notebook's spels (an id the folder has in another ofld, which
  shifted ids can produce, misfiled them). A file that was "identical"
  stayed unticked after a choice changed it: it is ticked now.
- uchaf, with its own Export cell, does not have this.

## 1.6.1 (engine 0.18.0)

- **The rule between ofld's no longer cuts across a taller clmn.** A
  clmn lifted to the top of its ofld leaves the flow, so an ofld was only
  as tall as the clmn that stayed, and the rule that ends it (and the
  next ofld) sat across a taller lifted clmn (seen in the spanned galley
  of luzhai: the rule above the last line of the right clmn). `addSpansTo`
  now puts a display-only `<div class="ofld-gap">` before such a rule,
  as tall as the overhang. The gaps, like the rules, are left out when
  the spels are measured, so `spels.json` is unchanged. In `addSpansTo`
  and `inHost`; synced to every `scoring-*.html`, `uchaf` included.

## 1.6.0 (engine 0.18.0)

- **Export merges with the data folder, ofld by ofld.** *Save to the data
  folder* used to propose the notebook's files in place of the folder's
  (protecting only a hand-edited `spels.json`). A piece is made one ofld
  at a time and edited by hand, so now:
  - an ofld not in the folder yet is added (its spels, para and linear
    score, after the others); an ofld that is in the folder is left as it
    is, with its hand edits (those in `spels.json` are found by comparing
    with `spels-raw.json`), unless you tick it to be replaced; an ofld
    only in the folder is kept (tick to drop it);
  - the same for `paras.json`, `scores.json`, `scores-timeToRead.json`,
    `spels-raw.json` and `onsets.json`; `config.json` is merged by key
    (default: add the keys the folder lacks); `measured.json` is the
    notebook's;
  - a score belongs to the ofld of its spels (a generator goes with the
    score before it); a table shows the scores the merge leaves, by
    number, since `scoreSettings` and `perScore` count them;
  - before it writes, each file it replaces is copied into
    `_export-backup/<date and time>/` in the folder (add that to
    `.gitignore`); if the copy fails the file is not written;
  - the downloads stay the notebook's own, complete files.
- **A score does not span oflds.** The `paras` cell cuts a para that runs
  across an ofld boundary (its pieces are `name`, `name~2` ...), so
  `paraList` (and `paras.json`, and the linear scores) never cross one.
  `paraNames` names the pieces (the onset editor and the table of
  performed scores use it).
- New cells: a markdown cell, "Export, ofld by ofld", and the merge cell
  (`canonical` ... `mergeConfig`: pure functions, no browser; the
  engine's tests run it as it is, `test/export-merge.test.js`). The
  Export cell is rewritten around them. `uchaf` keeps its own Export cell
  (its scores are generated, and it has no performance cells), so it is
  not at 1.6.0.

## 1.5.0 (engine 0.18.0)

- **No `html` in `spels.json`.** The record holds the facts about a spel
  (`string`, `leftvw`, `topvw`, `indentvw`, `font` ...) and the player
  makes its span from them (`spelHtml`, `fieldHtml` in the engine;
  `mount()` does it), so a hand edit of `leftvw`/`topvw` moves the spel
  and there is no second copy to keep in step. `getSpelArray` no longer
  writes `html`; it writes `inner` (the spel's HTML, with the elements
  that enclose it in the galley) for a spel whose content is more than
  its escaped `string`.
- **`fonts` in `config.json`.** The export adds the `fonts` table (config
  cell) to `config.json`, since the player needs it to give a spel its
  family and size (`fonts` is a config key in the engine's schema).
- The check view (`preview`) places the spels with `spelHtml`; the
  notebook loads `spel-html.js` from the engine (`escapeText`,
  `fontCss`, `spelHtml`). In uchaf the alternates are the base's record
  with a new id and string, no longer a rewrite of its `html`.
- Existing `spels.json` files are migrated once, with
  `node scripts/migrate-spels-html.mjs spels.json [--config config.json]
  [--write]` (it checks that the span the player will make is the one
  that was stored, and reports where a hand edit made them differ).

## 1.4.0 (engine 0.17.0)

- **`spels-raw.json`.** The export also writes a copy of `spels.json` as
  the notebook makes it (`WITH_RAW` in the export cell), for when
  `spels.json` is edited by hand: `diff spels-raw.json spels.json` shows
  the edits. Where the notebook saves into the data folder, a `spels.json`
  that differs from the `spels-raw.json` on disk is not selected for
  writing. (uchaf, which only downloads, gets the extra file.)

## 1.3.0 (engine 0.17.0)

- **Blank lines at the top of a `clmn`.** A column used to start at its
  first spel, so a blank line (or a `&nbsp;` line) before it was lost
  when it was lifted to the top of its ofld. Now those lines count, as
  they do inside a column: the first line break after the markup ends
  the markup's own line, and each further one is a blank line. Notebooks
  whose columns start right after the markup, or on the next line, measure
  exactly as before. Cells: `measureBoxes` (with `inHost`,
  `measureMarks`) and `addSpansTo`.

## 1.2.0 (engine 0.16.0)

The first stamp that names a fixed set of cells: the template had moved
on from 1.1.0 without a bump, so this lists everything since.

- **Fonts.** `<!--@ font:name -->` ... `<!--@ /font -->` sets the font of
  the spels inside it; the `fonts` table in the config cell maps names
  to a family or `{ family, sizeVw }`. The region is shown in that font
  in the galley and measured in it, whitespace included, so indents come
  out as displayed; exported spels carry `font` and the font in `html`.
- **Chinese.** Each Han character is a spel of its own, with its
  punctuation. The linear scores time a character by the letters of its
  pinyin (`romanize`, tiny-pinyin from a CDN, loaded only when the galley
  has Han characters).
- **Geometry.** The spanned galley is at least as tall as its tallest
  column.
- **Export.** Saves into `nbks/data/` after asking, per file; one record
  per line (`toLines`).
- **Performance.** Align a recording to derive performed scores, snap
  onsets to the sound, flag long durations.
- **Config.** `fadeOut`, `fadeStyle` and their refinements, `fadeMs`,
  `fadeInMs`, `fadeOutMs`, `clearPauseMs`, and `perScore` (expanded by
  `expandScoreSettings`); score items have a `duration`.
- **Page.** The notebook keeps its theme; the player's page chrome is
  scoped to pages with `#field`.

## 1.1.0 (engine 0.7.0)

`interParaMs`, `interFieldMs`; a score may override the gap at the end of
a unit.

## 1.0.0

The first template: the galley, the markup (`spel`, `para`, `clmn`,
`ofld`, `sctn`, `chpt`), measuring, linear scores from `timeToRead`, and
the export of `spels.json`, `paras.json`, `scores.json`, `config.json` and
`measured.json`.
