// CenzGPT's wiki: the markdown pages in /knowledge, read once per instance and
// placed whole in the system prompt. The wiki is small (a few thousand tokens),
// so there's nothing to retrieve: every fact is in front of the model on every
// question, and a fact that isn't written there can't be "found".
//
// knowledge/index.md is the human table of contents and isn't sent; pages load
// in its order (PAGE_ORDER), then any others alphabetically. HTML comments are
// editor notes and are stripped before the model sees a page.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Vercel bundles these files via `includeFiles` in vercel.json.
const KNOWLEDGE_DIR = path.join(__dirname, '..', 'knowledge');
const PAGE_ORDER = [
  'about.md',
  'career.md',
  'education.md',
  'skills.md',
  'projects.md',
  'this-website.md',
  'interests.md',
  'favorites.md',
  'life.md',
  'contact.md',
  'ground-rules.md',
];
const SKIP = new Set(['index.md', 'readme.md']);
const BIRTHDAY = { year: 1994, month: 8, day: 29 }; // knowledge/about.md

let cached;

const stripComments = (text) => text.replace(/<!--[\s\S]*?-->\s*/g, '').trim();

// Returns { text, version, pages }. Throws if the folder can't be read or is empty.
function loadWiki(dir = KNOWLEDGE_DIR) {
  if (cached && cached.dir === dir) return cached.wiki;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && !SKIP.has(f.toLowerCase()));
  const ordered = [
    ...PAGE_ORDER.filter((f) => files.includes(f)),
    ...files.filter((f) => !PAGE_ORDER.includes(f)).sort(),
  ];
  const pages = ordered
    .map((file) => ({ file, body: stripComments(fs.readFileSync(path.join(dir, file), 'utf8')) }))
    .filter((page) => page.body);
  if (!pages.length) throw new Error(`No wiki pages found in ${dir}`);
  const text = pages.map((page) => `<page name="${page.file}">\n${page.body}\n</page>`).join('\n\n');
  const version = crypto.createHash('sha256').update(text).digest('hex').slice(0, 10);
  const wiki = { text, version, pages: pages.map((p) => p.file) };
  cached = { dir, wiki };
  return wiki;
}

// His age on a given date, so the wiki never goes stale on it.
function ageOn(date = new Date()) {
  const { year, month, day } = BIRTHDAY;
  const m = date.getUTCMonth() + 1;
  const hadBirthday = m > month || (m === month && date.getUTCDate() >= day);
  return date.getUTCFullYear() - year - (hadBirthday ? 0 : 1);
}

module.exports = { loadWiki, ageOn, KNOWLEDGE_DIR, PAGE_ORDER };
