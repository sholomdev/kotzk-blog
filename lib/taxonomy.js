// The blog's categories and topics, and the rules that tag posts automatically.
//
// Every post is tagged at build time by matching the patterns below against
// its title and text, so new posts are organized without any extra work.
// To add a topic: add an entry to TOPICS. To fix a wrong automatic tag on one
// post, add  removeTags: ["Tag name"]  to that post's front matter.

export const CATEGORIES = [
  { name: "Weekly Parsha", description: "Torah thoughts on the weekly Torah portion, arranged by parsha." },
  { name: "Kotzker Rebbe", description: "The teachings, sayings and stories of Rabbi Menachem Mendel of Kotzk (1787–1859)." },
  { name: "Divrei Torah", description: "Essays and shiurim on Torah, Chumash, Gemara and the classic commentaries." },
  { name: "Family History", description: "The Kotzker dynasty and the Morgenstern, Sklar and Janowski families: ancestors, letters and memories." },
  { name: "Yahrzeits & Remembrance", description: "Yahrzeit speeches, hespedim and tributes to those who have passed." },
  { name: "Family Celebrations", description: "Bar mitzvahs, weddings, births and other simchas." },
  { name: "Holidays", description: "Rosh Hashanah to Tisha B'Av: posts about the Yomim Tovim and special Shabbosim." },
  { name: "Jewish History", description: "Zionism, the Holocaust, American Jewish history, the Civil War and more." },
  { name: "Synagogues & Travels", description: "Shuls, rabbis and Shabbosim around Chicago, Toronto, Florida, Los Angeles and beyond." },
  { name: "My Life", description: "A personal journal: weeks, Shabbosim, family and friends." },
];

// Old WordPress category names -> new ones.
export const CATEGORY_RENAMES = {
  "Parsha": ["Weekly Parsha"],
  "Kotzker Stories": ["Kotzker Rebbe"],
  "Chidushei Harim": ["Kotzker Rebbe"],
  "Lukaver Rebbe - Rabbi Ttzvi Hersh Morgenstern": ["Family History"],
  "My Father": ["Family History", "Yahrzeits & Remembrance"],
  "Yahrzeit Speeches": ["Yahrzeits & Remembrance"],
  "Synogagues I Attended": ["Synagogues & Travels"],
  "Zionism": ["Jewish History"],
  "Feeling Ones Burden": ["Divrei Torah"],
  "Jewish Machshava": ["Divrei Torah"],
  "Uncategorized": [],
  "My Life": [], // re-assigned below to journal-style posts only
};

// ---------------------------------------------------------------- parshas --
// Patterns run on normalized text: lower case, apostrophes removed, dashes -> spaces.
const V = "va? ?"; // "Va", "V'" or nothing, as in VaYishlach / V'Yigash / Vayishlach
export const BOOKS = [
  { name: "Bereishis", english: "Genesis", parshas: [
    ["Bereishis", "b(?:e|a)?rei?shi[st]"], ["Noach", "noa(?:ch|h)"], ["Lech Lecha", "lech l[ae]ch[ae]"],
    ["Vayeira", `${V}y[ae]i?r[ae]h?`], ["Chayei Sarah", "cha(?:yei|yey|ya|i|yeh) s[ao]rah?"], ["Toldos", "told(?:os|ot|ois)"],
    ["Vayeitzei", `${V}yei?t[sz][ea]i?h?`], ["Vayishlach", `${V}yishlach`], ["Vayeishev", `${V}yei?sh[ae]v`],
    ["Mikeitz", "mik[ae]i?tz"], ["Vayigash", `${V}yigash`], ["Vayechi", `${V}y[ei]ch[iy]`] ] },
  { name: "Shemos", english: "Exodus", parshas: [
    ["Shemos", "sh[e]?mo[st]"], ["Va'eira", "va ?ei?rah?"], ["Bo", "bo"], ["Beshalach", "b[e]? ?shalach"],
    ["Yisro", "yisr[oa]"], ["Mishpatim", "mishpatim"], ["Terumah", "t[e]?rum[ae]?h?"],
    ["Tetzaveh", "t[e]?tzaveh|tzavah"], ["Ki Sisa", "ki (?:sisa|tisa|tissa|sissa)"],
    ["Vayakhel", `${V}yakh[e]?i?l`], ["Pekudei", "p[e]?kudei"] ] },
  { name: "Vayikra", english: "Leviticus", parshas: [
    ["Vayikra", `${V}yikra`], ["Tzav", "tzav"], ["Shemini", "sh[ei]?m[ie]ni(?! atz)"], ["Tazria", "tazria"],
    ["Metzora", "metzora"], ["Acharei Mos", "ac?ha?rei mo[st]"], ["Kedoshim", "kedoshim"], ["Emor", "emor"],
    ["Behar", "behar"], ["Bechukosai", "b[e]?chuko[st]a?i"] ] },
  { name: "Bamidbar", english: "Numbers", parshas: [
    ["Bamidbar", "b[ae]?midbar"], ["Naso", "nas?so|nasah"], ["Beha'alosecha", "b[ae]ha ?a?lo[st]e?cha|בהעלותך"],
    ["Shelach", "shelach"], ["Korach", "korach"], ["Chukas", "chuk[ao][st]"], ["Balak", "balak"],
    ["Pinchas", "pinch[ao][st]"], ["Matos", "matt?[o][st]"], ["Masei", "mas?sei"] ] },
  { name: "Devarim", english: "Deuteronomy", parshas: [
    ["Devarim", "d[e]?v[ao]rim"], ["Va'eschanan", "va? ?e[st]?[st]?chanan"], ["Eikev", "ei?kev"],
    ["Re'eh", "re ?eh"], ["Shoftim", "shoftim"],
    ["Ki Seitzei", "ki (?:s|t|tz)?e?i?t?[sz]{1,2}e[ih]?"], ["Ki Savo", "ki (?:savo|tavo)"],
    ["Nitzavim", "n[ei]tz?a?vim"], ["Vayeilech", `${V}yei?l[ei]ch`], ["Haazinu", "ha ?a?ze?i?nu"],
    ["V'zos Habracha", "v ?zos habrach?a"] ] },
];
// Book names that are also parsha names only count when the text says "Parshas ...".
const NEEDS_PARSHA_WORD = new Set(["Bereishis", "Shemos", "Vayikra", "Bamidbar", "Devarim", "Bo"]);

// ----------------------------------------------------------------- topics --
// [name, pattern, minimum mentions in the text (a match in the title always counts)]
const T = (group, rows) => rows.map(([name, pattern, min = 2]) => ({ group, name, pattern, min }));
export const TOPICS = [
  ...T("Holidays", [
    ["Rosh Hashanah", "rosh hashann?ah?"], ["Yom Kippur", "yom kippur"], ["Sukkos", "s[uo]c?kk?o[st]"],
    ["Simchas Torah", "simchas torah|shemini atzer[ae]s"], ["Chanukah", "c?hann?uk?kah?"], ["Purim", "purim"],
    ["Pesach", "pesach|passover", 3], ["Shavuos", "sh[ae]v[uo]o?[st]"], ["Tisha B'Av", "tisha b ?av"],
    ["Shabbos Nachamu", "nach[ua]mu"], ["Thanksgiving", "thanksgiving"],
  ]),
  ...T("Kotzk & Chassidus", [
    ["Kotzker Rebbe", "kotzke?r?|menachem mendel of kotzk", 3], ["Kotzker Stories", "kotzker stor(?:y|ies)"],
    ["Chidushei HaRim", "ch[ie]dush[ae]i ?harim|gerrer rebbe"], ["Avnei Nezer", "avnei? n[ae]zer|sochach?over"],
    ["Lukaver Rebbe", "luk[ao]ver|lukov|tzvi hersh morgenstern"], ["Admor Dovid Morgenstern", "dovid morgenstern"],
    ["Pilaver Rebbe", "pilaver|pilov"], ["Vorka", "vorka"], ["Chabad", "chabad|lubavitch", 4],
  ]),
  ...T("Rabbis & Thinkers", [
    ["Rav Kook", "rav kook|rabbi kook|avrohom yitzchok kook|abraham isaac kook"],
    ["Rabbi Joseph B. Soloveitchik", "(?:yosef ber|joseph b|yosef dov|the rov) soloveit?chik|the rov\\b"],
    ["Rabbi Meir Soloveichik", "meir (?:yaakov |yakov |y )?soloveic? ?hik"],
    ["Rabbi Aaron Soloveichik", "aaron soloveichik|yeshivas brisk"],
    ["Rabbi Jonathan Sacks", "jonathan sacks|rabbi sacks|lord sacks"],
    ["Rabbi Samson Raphael Hirsch", "raphael hirsch|rafael hirsch|r ?s ?r hirsch"],
    ["Netziv", "netziv|berlin \\(ha natziv"], ["Malbim", "malbim"], ["Vilna Gaon", "vilna gaon|gra"],
    ["Ba'al HaTurim", "baal ?hat?t?urim"], ["Or HaChaim", "or hachaim"], ["Chovos HaLevavos", "chovos halevavos"],
    ["Meshech Chochma", "mesh[ae]c?h chochm?a?h?"], ["Rabbi Shlomo Riskin", "riskin"], ["Rabbi Efrem Goldberg", "efrem goldberg|rabbi goldberg"],
    ["Rabbi David Wolkenfeld", "wolkenfeld"], ["Rabbi Shnayer Leiman", "leiman"], ["Rabbi Yitzchok Breitowitz", "breitowitz"],
    ["Rabbi Tzvi Yehuda", "tzvi yehuda"], ["Rabbi Dovid Kotlarski", "kotlarski"], ["Rabbi Adin Steinsaltz", "steinsaltz"],
    ["Rabbi Leibush Noble", "leibush noble|rabbi noble"], ["Rabbi Yehuda Leib Graubart", "graubart"],
    ["Chazzan Silber", "silber"], ["Chazzan Moshe Kraus", "moshe kraus"],
  ]),
  ...T("History", [
    ["Zionism", "zionis[mt]"], ["Theodor Herzl", "her?t?zl"], ["Ze'ev Jabotinsky", "jabotinsky"],
    ["Holocaust", "holocaust|auschwitz|aushwitz|dachau|warsaw ghetto|nazis?\\b"], ["Israel", "israel(?!i)|eretz yisr", 6],
    ["Civil War", "civil war|confedera|gettysburg|union army"], ["Abraham Lincoln", "lincoln"],
    ["Gettysburg", "gettysburg"], ["Lucy Dawidowicz", "da[wv]idowicz"], ["Setsuzo Kotsuji", "k[ou]t?suji"],
  ]),
  ...T("Places", [
    ["Toronto", "toronto", 3], ["Boca Raton", "boca", 3], ["Florida", "florida|boynton", 3],
    ["Los Angeles", "los angeles|\\bla shuls|\\bin la\\b|\\bto la\\b|los feliz", 3], ["Baltimore", "baltimore", 2],
    ["New York", "new york|manhattan|brooklyn", 3], ["Jerusalem", "jerusalem|yerushalayim", 3],
    ["Poland", "poland|warsaw|polish", 3], ["Omaha", "omaha"],
  ]),
  ...T("Shuls", [
    ["Anshe Sholom", "anshei? sh[ao]l[eo]m|asbi"], ["Chabad of East Lakeview", "chabad of (?:east )?lakeview"],
    ["Boca Raton Synagogue", "boca raton synag|\\bbrs\\b"], ["Mishna Ugemara", "mishn[ae] ?u ?g[ae]m[ao]r[ao]?h?|mishne ugmoro"],
    ["Chabad of Los Feliz", "l[ao]s feliz"], ["The BAYT", "\\bbayt\\b"], ["Bnei Ruven", "bnei ruv[ae]i?n"],
  ]),
  ...T("Family", [
    ["Sklar Family", "sklar"], ["Janowski Family", "janowski"], ["Glenner Family", "glenner", 3],
    ["Morgenstern Family", "morgenstern", 4],
  ]),
  ...T("Subjects", [
    ["Daf Yomi", "daf yomi"], ["Bar & Bas Mitzvahs", "ba[rst] mitzvah"], ["Weddings", "wedding|auf ?ruf|engage(?:d|ment)"],
    ["Yahrzeits", "y[ae]?h?a?rh?[zt]ei?it|yharzeit", 2], ["Speeches & Shiurim", "speech|sermon|shiur i gave|my shiur|lecture|hesped|class [0-9]"],
    ["Seforim", "sefer|seforim|chumash collection", 3], ["Jewish Soldiers", "jewish soldiers|idf\\b"],
  ]),
];

export const TOPIC_GROUPS = ["Kotzk & Chassidus", "Holidays", "Rabbis & Thinkers", "History", "Places", "Shuls", "Family", "Subjects"];

// ---------------------------------------------------------------- helpers --
export const slugify = (s) =>
  String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[’'`]/g, "").replace(/&/g, "and").replace(/[^a-z0-9֐-׿]+/g, "-").replace(/^-+|-+$/g, "");

export const categoryUrl = (name) => `/category/${slugify(name)}/`;
export const tagUrl = (name) => (PARSHA_NAMES.has(name) ? `/parsha/${slugify(name)}/` : `/tag/${slugify(name)}/`);

export const normalize = (s) =>
  String(s || "")
    .replace(/&#8217;|&#8216;|&rsquo;|&lsquo;|&#039;|&#39;/g, "'")
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .toLowerCase()
    .replace(/[֑-ׇ]/g, "")      // Hebrew vowels and cantillation
    .replace(/[’'‘`ʼ´׳״"”“]/g, "")
    .replace(/[-–—_/]/g, " ")
    .replace(/\s+/g, " ");

export const htmlToText = (html) =>
  String(html || "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");

const compile = (p) => new RegExp(`(?<![a-z֐-׿])(?:${p})(?![a-z֐-׿])`, "g");
export const PARSHAS = BOOKS.flatMap((b) => b.parshas.map(([name, pattern]) => ({
  name, book: b.name, re: compile(pattern),
  reWithWord: new RegExp(`(?:parsh\\w*|sedr\\w*) (?:${pattern})(?![a-z])`),
})));
const PARSHA_NAMES = new Set(PARSHAS.map((p) => p.name));
const COMPILED = TOPICS.map((t) => ({ ...t, re: compile(t.pattern) }));
const count = (re, s) => (s.match(re) || []).length;

/** Which parshas is this post about? Looks at the title, then the opening lines. */
export function findParshas(title, text) {
  const t = normalize(title);
  const inTitle = PARSHAS.filter((p) => {
    if (p.name === "Bo") return p.reWithWord.test(t);
    // In a title a book name is the parsha, unless a verse number follows ("Bereishis 9:20").
    if (NEEDS_PARSHA_WORD.has(p.name)) return new RegExp(`${p.re.source}(?! \d+[:.]| verse| pasuk| chapter)`).test(t);
    return count(p.re, t) > 0;
  });
  if (inTitle.length) return inTitle.map((p) => p.name);
  const opening = normalize(text).slice(0, 400);
  return PARSHAS.filter((p) => p.reWithWord.test(opening)).map((p) => p.name);
}

/** Automatic topics for a post. */
export function findTopics(title, text) {
  const t = normalize(title);
  const body = normalize(text);
  return COMPILED.filter((x) => count(x.re, t) > 0 || count(x.re, body) >= x.min).map((x) => x.name);
}

const has = (list, ...names) => names.some((n) => list.includes(n));

/** Final categories: the post's own (renamed) plus ones implied by its topics. */
export function classify({ title = "", text = "", categories = [], tags = [], removeTags = [] }) {
  const parshas = findParshas(title, text);
  const auto = findTopics(title, text);
  const topics = [...new Set([...parshas, ...auto, ...tags])].filter((x) => !removeTags.includes(x));
  const cats = new Set(categories.flatMap((c) => CATEGORY_RENAMES[c] ?? [c]));
  const t = normalize(title);

  if (parshas.length) cats.add("Weekly Parsha");
  if (/kotzk/.test(t) || count(/kotzk/g, normalize(text)) >= 6 || has(topics, "Kotzker Stories")) cats.add("Kotzker Rebbe");
  if (has(topics, "Lukaver Rebbe", "Admor Dovid Morgenstern", "Pilaver Rebbe") || /grandfather|grandmother|bubb?[iy]|zeid[iy]|zedi|my father|my mother/.test(t)) cats.add("Family History");
  if (/yahrzeit|yarhziet|yharzeit|hesped|tzl\b|passing|sheloshim|\bzl\b/.test(t) || count(/y[ae]?h?a?rh?[zt]ei?it/g, normalize(text)) >= 3) cats.add("Yahrzeits & Remembrance");
  if (/ba[rs] mitzvah|wedding|simch|engagement|aufruf|sholem zachor/.test(t)) cats.add("Family Celebrations");
  if (COMPILED.some((x) => x.group === "Holidays" && x.name !== "Thanksgiving" && count(x.re, t) > 0)) cats.add("Holidays");
  const history = COMPILED.filter((x) => x.group === "History" && x.name !== "Israel");
  const body = normalize(text);
  if (history.some((x) => count(x.re, t) > 0) || history.reduce((n, x) => n + count(x.re, body), 0) >= 6) cats.add("Jewish History");
  if (/trip|travel|shuls?\b|synagog|redux|boca raton|omaha|baltimore|toronto|florida|\bla\b/.test(t)) cats.add("Synagogues & Travels");
  // Journal entries: titles that are a date or a week, or "Shabbos ..." diaries, or anything not otherwise filed.
  const journal = /^(?:week of|(?:shabbos )?(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|\d{1,2} \d{1,2} \d{4}|repost|trip)/.test(t) ||
    /\b(?:week|trip)\b/.test(t) || (categories.includes("My Life") && !cats.has("Divrei Torah") && cats.size <= 1);
  if (journal || !cats.size) cats.add("My Life");

  const order = CATEGORIES.map((c) => c.name);
  return {
    parshas,
    categories: [...cats].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    tags: topics,
  };
}

export const topicGroup = (name) =>
  PARSHA_NAMES.has(name) ? "Parsha" : (TOPICS.find((t) => t.name === name)?.group ?? "Other");
