// Shared parser, independent of Vite.
/* lower case, no punctuation, plurals folded, "the" dropped */
export function normName(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/\b(\d+)\s*s\b/g, "$1 sec")
    .replace(/[‘’'`]/g, "")
    .replace(/[^a-z0-9×/½]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((w, i) => !(i === 0 && w === "the"))
    .map((w) => (w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w))
    .join(" ");
}

export function parseLibrary(md) {
  const out = [];
  let section = "";
  String(md || "").split(/\r?\n/).forEach((line) => {
    const h = line.match(/^##\s+(.+)$/);
    if (h) { section = h[1].trim(); return; }
    const m = line.match(/^\*\*(.+?)\*\*\s*[—-]\s*(.+)$/);
    if (!m) return;
    const n = m[1].trim(), text = m[2].trim();
    const names = [];
    n.split(/\s+\/\s+/).forEach((part) => {
      names.push(part);
      const br = part.match(/^(.*?)\s*\((.+)\)\s*$/);
      /* the bracket is another name for it, unless it only qualifies it:
         "(WARM-UP)", "(ON PARALLETTES)", "(10 SECONDS)", "(RIDE OR RUN)" */
      if (br) { names.push(br[1]); if (!/^(warm-up|on |\d+ seconds|ride or run)/i.test(br[2])) names.push(br[2]); }
    });
    const also = text.match(/also called\s+([^.]+)/i);
    if (also) also[1].split(/,\s*|\s+or\s+|\s+and\s+/).forEach((x) => names.push(x));
    out.push({ n, section, text, names: names.map((x) => x.trim()).filter(Boolean) });
  });
  return out;
}

