// Builds the deployable site into dist/: copies the German site as-is and
// generates the English site (dist/en/*.html) from it. Every [data-i18n] /
// [data-i18n-html] element gets its English text from assets/js/i18n.js, so
// Google sees real English HTML at its own URL instead of a JS language swap.
// Run: node scripts/build.mjs  (Netlify runs it on every deploy)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://m-advokatur.li';

// Not part of the published site
const SKIP = new Set(['.git', '.claude', '.gitignore', 'dist', 'scripts', 'presentations', 'node_modules', 'netlify.toml']);

// English <title> / meta description per page (og:/twitter: tags reuse these)
const PAGES = {
  'index': {
    title: 'Lawyer & Notary in Schaan, Liechtenstein | Mairhofer Advokatur',
    description: 'Mairhofer Advokatur: personal legal advice in Liechtenstein, Austria and Poland. Corporate law, foundations and trusts, real estate, financial markets law, dispute resolution and more.',
  },
  'team': {
    title: 'Our Team | Mairhofer Advokatur',
    description: 'Remo Mairhofer, attorney-at-law and trustee, and Dr. Tomasz Klimek, public notary and partner: the team of Mairhofer Advokatur in Liechtenstein.',
  },
  'remo-mairhofer': {
    title: 'Remo Mairhofer | Attorney-at-Law, Trustee & Founder | Mairhofer Advokatur',
    description: 'Remo Mairhofer is an attorney-at-law and licensed trustee in Schaan and founder of Mairhofer Advokatur, focusing on foundations, trusts and cross-border structures in Liechtenstein.',
  },
  'tomasz-klimek': {
    title: 'Dr. Tomasz Klimek | Attorney-at-Law & Notary | Mairhofer Advokatur',
    description: 'Dr. Tomasz Klimek is a public notary and attorney-at-law in Liechtenstein, Austria and Poland, and a partner at Mairhofer Advokatur.',
  },
  'private-clients': {
    title: 'Foundations, Trusts & Establishments in Liechtenstein | Private Clients | Mairhofer Advokatur',
    description: 'Liechtenstein foundations, trusts and establishments: Mairhofer Advokatur advises private clients and non-profits on choosing, setting up and governing their structures.',
  },
  'digital-business': {
    title: 'Digital Business, Data Protection & AI Law | Lawyer Liechtenstein | Mairhofer Advokatur',
    description: 'Digital business law in Liechtenstein: data protection, AI compliance, digital contracts and reputation protection for companies and individuals.',
  },
  'finanzmarktrecht': {
    title: 'Banking, Insurance & Financial Markets Law | Lawyer Liechtenstein | Mairhofer Advokatur',
    description: 'Banking, insurance and financial markets law in Liechtenstein: financing agreements, security arrangements and regulatory support for banks, insurers and SMEs.',
  },
  'gesellschaftsrecht': {
    title: 'Corporate & Commercial Law | Lawyer Liechtenstein | Mairhofer Advokatur',
    description: 'Corporate and commercial law in Liechtenstein: company formation, articles and shareholder agreements, cooperation agreements and contract review.',
  },
  'immobilienrecht': {
    title: 'Real Estate & Construction Law | Lawyer Liechtenstein | Mairhofer Advokatur',
    description: 'Real estate and construction law in Liechtenstein: property purchases, exchanges and transfers, land register entries and construction contracts.',
  },
  'streitbeilegung': {
    title: 'Dispute Resolution & Litigation | Lawyer Liechtenstein | Mairhofer Advokatur',
    description: 'Dispute resolution and litigation in Liechtenstein: representation before courts and authorities in civil disputes, appeals and enforcement.',
  },
  'sitemap': {
    title: 'Sitemap | Mairhofer Advokatur',
    description: 'Overview of all pages of Mairhofer Advokatur, law firm in Schaan, Liechtenstein.',
  },
  'data-protection': {
    title: 'Privacy Policy | Mairhofer Advokatur',
    description: 'Privacy policy of Mairhofer Advokatur, law firm in Schaan, Liechtenstein.',
  },
  'imprint': {
    title: 'Legal Notice | Mairhofer Advokatur',
    description: 'Legal notice of Mairhofer Advokatur, law firm in Schaan, Liechtenstein.',
  },
};

// German attribute text (alt, aria-label) that is not in i18n.js
const ATTR_EN = {
  'Büro Schaan': 'Schaan office',
  'Büro Wien': 'Vienna office',
  'Büro Kraków': 'Kraków office',
  'Bank-, Versicherungs- und Finanzmarktrecht': 'Banking, Insurance & Financial Markets Law',
  'Gesellschafts- und Handelsrecht': 'Corporate & Commercial Law',
  'Immobilien- und Baurecht': 'Real Estate & Construction Law',
  'Streitbeilegung und Prozessführung': 'Dispute Resolution & Litigation',
  'Hauptnavigation': 'Main navigation',
  'Mairhofer Advokatur – Startseite': 'Mairhofer Advokatur – Home',
  'Rechtliche Links': 'Legal links',
  'Sprache': 'Language',
};

const i18nSrc = fs.readFileSync(path.join(ROOT, 'assets/js/i18n.js'), 'utf8');
const { en } = new Function(i18nSrc.slice(0, i18nSrc.indexOf('function applyLanguage')) + 'return translations;')();

const escText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => escText(s).replace(/"/g, '&quot;');
const missing = new Set();

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (from === ROOT && (SKIP.has(entry.name) || entry.name.endsWith('.md'))) continue;
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}

// Replace the content of every element carrying data-i18n / data-i18n-html.
// Walks nested same-name tags so inner markup (e.g. <span> in <span>) is handled.
function translateElements(html) {
  const openRe = /<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?\sdata-i18n(-html)?="([^"]+)"[^>]*>/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = openRe.exec(html))) {
    const [openTag, tag, isHtml, key] = m;
    const contentStart = m.index + openTag.length;
    const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    tagRe.lastIndex = contentStart;
    let depth = 1;
    let t;
    while (depth && (t = tagRe.exec(html))) depth += t[1] ? -1 : (t[0].endsWith('/>') ? 0 : 1);
    if (depth) throw new Error(`Unclosed <${tag}> for key ${key}`);
    const contentEnd = t.index;
    const value = en[key];
    out += html.slice(last, contentStart);
    if (value === undefined) {
      missing.add(key);
      out += html.slice(contentStart, contentEnd);
    } else {
      out += isHtml ? value : escText(value);
    }
    last = contentEnd;
    openRe.lastIndex = contentEnd;
  }
  return out + html.slice(last);
}

// Relative links: pages go to their English version, everything else to the site root
function rewriteUrls(html) {
  return html.replace(/\b(href|src|poster)=(["'])([^"']*)\2/g, (all, attr, q, url) => {
    if (!url || /^(https?:|\/\/|\/|#|mailto:|tel:|data:|javascript:)/.test(url)) return all;
    const [file, hash] = url.split('#');
    const suffix = hash !== undefined ? `#${hash}` : '';
    const page = file.replace(/\.html$/, '');
    if (file === 'index.html') return `${attr}=${q}/en/${suffix}${q}`;
    if (file.endsWith('.html') && PAGES[page]) return `${attr}=${q}/en/${file}${suffix}${q}`;
    return `${attr}=${q}/${url}${q}`;
  });
}

function toEnglish(html, name) {
  const meta = PAGES[name];
  const enUrl = name === 'index' ? `${SITE}/en/` : `${SITE}/en/${name}.html`;
  let h = html;
  h = h.replace(/<html lang="de"/, '<html lang="en"');
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${escText(meta.title)}</title>`);
  h = h.replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, `$1${escAttr(meta.title)}`);
  h = h.replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, `$1${escAttr(meta.description)}`);
  h = h.replace(/(<link rel="canonical" href=")[^"]*/, `$1${enUrl}`);
  h = h.replace(/(<meta property="og:url" content=")[^"]*/, `$1${enUrl}`);
  h = h.replace(/(<meta property="og:locale" content=")de_LI/, '$1en_GB');

  // Language switcher: mark EN as the current version
  h = h.replace(/<a class="active" (href="[^"]*" hreflang="de" lang="de") aria-current="true">Deutsch<\/a>/, '<a $1>Deutsch</a>');
  h = h.replace(/<a (href="[^"]*" hreflang="en" lang="en")>English<\/a>/, '<a class="active" $1 aria-current="true">English</a>');
  h = h.replace(/<summary class="lang-btn" aria-label="Sprache wählen">DE</, '<summary class="lang-btn" aria-label="Choose language">EN<');

  h = translateElements(h);
  h = h.replace(/\b(alt|aria-label)="([^"]*)"/g, (all, attr, val) => {
    const plain = val.replace(/&amp;/g, '&');
    return ATTR_EN[plain] ? `${attr}="${escAttr(ATTR_EN[plain])}"` : all;
  });
  return rewriteUrls(h);
}

fs.rmSync(DIST, { recursive: true, force: true });
copyDir(ROOT, DIST);
fs.mkdirSync(path.join(DIST, 'en'), { recursive: true });

for (const name of Object.keys(PAGES)) {
  const html = fs.readFileSync(path.join(ROOT, `${name}.html`), 'utf8');
  fs.writeFileSync(path.join(DIST, 'en', `${name}.html`), toEnglish(html, name));
}

if (missing.size) console.warn(`Missing EN translations (German kept): ${[...missing].join(', ')}`);
console.log(`Built dist/ with ${Object.keys(PAGES).length} English pages.`);
