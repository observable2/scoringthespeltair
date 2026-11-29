// The markup of a spel, made from its record: `spels.json` holds the
// facts about each spel (its text, where it goes, its font) and the
// player makes the HTML from them, so that editing a spel's `leftvw`
// or `topvw` by hand moves it.
//
//   spelHtml(spel, { id, fonts, visible })   one span, as a string
//   fieldHtml(spels, { fonts, visible })     all of a Map's spans
//   fontCss(name, fonts)                     the CSS of a font name
//
// A span is absolutely positioned at `leftvw`, `topvw` (in vw, from
// the field's origin) and carries
//   - `white-space:pre`: the spel's own spaces and line breaks are kept
//     wherever it is played;
//   - `text-indent:<indentvw>vw`, for a spel of several lines (how far
//     its first line starts to the right of the box's left edge);
//   - the font's family and size, if the record names a `font` (a key
//     of the config's `fonts` table, see below).
// Its content is `inner`, the spel's HTML, if the record has one (a
// spel with markup in it: <em>, <cite> ...), otherwise `string`, the
// spel's text, escaped. The `id` is the record's `id`, or the key of
// its Map (the older spels.json files have no `id`); any `html` the
// record may still carry is ignored.
//
// `fonts` is the table the notebook used when it measured the spels:
//   { cursive: { family: "Liu Jian Mao Cao", sizeVw: 5 },
//     mono: "Spline Sans Mono" }   // a plain string: a family, no size
// and is exported as `fonts` in config.json. Pure string functions: no
// browser needed.

const escapeAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const escapeText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// An entry of `fonts` as { family, sizeVw }.
const fontEntry = (name, fonts = {}) => {
  const e = fonts[name];
  if (e === undefined)
    throw new Error(`scoringthespeltair: the spels use the font "${name}", which the config's \`fonts\` does not name (known: ${Object.keys(fonts).join(", ") || "none"})`);
  return typeof e === "string" ? { family: e } : e;
};

// The CSS declarations of a font name ("" for none): its family and its
// size, if it has one. Single quotes, so that it can sit inside a
// style="..." attribute.
function fontCss(name, fonts) {
  if (!name) return "";
  const { family, sizeVw } = fontEntry(name, fonts);
  return `font-family:'${family}', serif` + (sizeVw ? `;font-size:${sizeVw}vw` : "");
}

function spelHtml(spel, { id = spel.id, fonts, visible = false } = {}) {
  if (id === undefined) throw new Error("scoringthespeltair: spelHtml needs an id (the record's, or the key of its Map)");
  const { leftvw, topvw, indentvw, font, inner, string } = spel;
  const style = `left:${leftvw}vw;top:${topvw}vw;white-space:pre`
    + (indentvw ? `;text-indent:${indentvw}vw` : "")
    + (font ? `;${fontCss(font, fonts)}` : "");
  return `<span id="${escapeAttr(id)}" class="${visible ? "spel visible" : "spel"}" style="${style}">${inner ?? escapeText(string ?? "")}</span>`;
}

// `spels` is a Map of id -> spel (as the pages build it from
// spels.json); the Map's key is the id of a record that has none.
function fieldHtml(spels, { fonts, visible = false } = {}) {
  return Array.from(spels, ([key, spel]) => spelHtml(spel, { id: spel.id ?? key, fonts, visible })).join("");
}

export { spelHtml, fieldHtml, fontCss, escapeText };
