/* Looks for mistakes in the site before it is published: files that should not be public, links that go
   nowhere, code that the security policy would block, invalid structured data... It only reads this
   folder (Node.js 22 or later, nothing to install):

     node tools/check-site.js

   Cloudflare runs it before every deployment ("build" in wrangler.jsonc). If it finds a problem, nothing
   is published and okzgn.com stays as it was.
*/

var fs = require('fs');
var path = require('path');
var vm = require('vm');
var zlib = require('zlib');

var ROOT = path.join(__dirname, '..');
var SITE = 'https://okzgn.com';

// The kinds of file that the site uses. One of any other kind is most likely there by mistake.
var TYPES = /\.(html|css|js|json|svg|png|webp|ico|woff2|xml|txt)$/;

// What must never be public. tools/check-live.js asks the published site for the same addresses.
var PRIVATE = [
  '.git/HEAD', '.git/config', '.github/workflows/check.yml', '.assetsignore', '.gitignore', '.env', '.dev.vars',
  '_headers', 'wrangler.jsonc', 'package.json', 'package-lock.json', 'node_modules/wrangler/bin/wrangler.js',
  'README.md', 'tools/check-site.js', 'articles/blank/index.html', 'es/articles/blank/index.html', 'elias.png',
  'NotoSans-Regular.ttf'
];

// Links that go nowhere on purpose: the script of the router demo (test.router.html) handles them.
var DEMO_LINKS = ['/login', '/auth', '/dashboard'];

// The most that a page may load in HTML, CSS and JavaScript, compressed, in KB.
var MAX_WEIGHT = 120;

var VOID_TAGS = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;

module.exports = { site: SITE, privateFiles: PRIVATE, publishedFiles: publishedFiles, addressOf: addressOf, headersFor: headersFor, read: read };

if (require.main === module) {
  var result = check();
  result.problems.forEach(function (problem) { console.error(problem); });
  console.log(result.summary + (result.problems.length ? result.problems.length + ' problems.' : 'no problems.'));
  // While working on the site ("wrangler dev") the problems are shown, but they do not stop anything.
  if (result.problems.length && process.env.WRANGLER_COMMAND !== 'dev') { process.exitCode = 1; }
}

function check() {
  var problems = [], links = 0;
  var files = publishedFiles();
  var pages = {}, byAddress = {};

  function report(file, line, text) { problems.push(file + (line ? ':' + line : '') + ': ' + text); }

  PRIVATE.forEach(function (file) {
    if (!isPrivate(file)) { report('.assetsignore', 0, file + ' would be public'); }
  });

  files.forEach(function (file) {
    byAddress[addressOf(file)] = byAddress['/' + file] = file;
    if (!TYPES.test(file)) { report(file, 0, 'would be public, and the site uses no files of this kind: add it to .assetsignore, or its kind to TYPES in tools/check-site.js'); }
    if (/\.html$/.test(file)) { pages[file] = parse(read(file), function (line, text) { report(file, line, text); }); }
  });
  files.forEach(function (file) {
    if (/\.(html|css|js|json|svg|xml|txt)$/.test(file)) { checkText(file); }
  });

  var sitemap = (read('sitemap.xml').match(/<loc>[^<]*/g) || []).map(function (loc) {
    loc = loc.slice(5);
    return URL.canParse(loc) ? new URL(loc).href : loc;
  });
  sitemap.forEach(function (url) {
    if (!byAddress[url.replace(SITE, '')]) { report('sitemap.xml', 0, url + ' does not exist'); }
  });

  Object.keys(pages).forEach(checkPage);

  return { problems: problems, summary: 'Checked ' + files.length + ' files, ' + Object.keys(pages).length + ' pages and ' + links + ' internal links: ' };

  function checkText(file) {
    var bytes = fs.readFileSync(path.join(ROOT, file)), text = read(file);
    if (text.charCodeAt(0) === 0xFEFF) { report(file, 0, 'starts with a byte order mark'); }
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (error) { report(file, 0, 'is not valid UTF-8'); }

    try {
      // Node.js cannot check this way a module, that is, a script with "import" or "export".
      if (/\.js$/.test(file) && !/^\s*(import|export)\b/m.test(text)) { new vm.Script(text, { filename: file }); }
      if (/\.json$/.test(file)) { JSON.parse(text); }
    } catch (error) { report(file, Number((String(error.stack).match(/^.*\.js:(\d+)/) || [])[1]) || 0, error.message); }

    if (/\.css$/.test(file)) {
      var code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"\n]*"/g, function (value) { return value.replace(/[{}]/g, ''); });
      if (code.split('{').length !== code.split('}').length) { report(file, 0, 'has a brace that is not closed, or one too many'); }
      (code.match(/url\([^)]*\)/g) || []).forEach(function (value) {
        value = value.slice(4, -1).replace(/^["']|["']$/g, '');
        // url(#id) is a drawing inside the page that uses the style sheet.
        if (value.charAt(0) !== '#') { checkLink(file, 0, value); }
        else if (!Object.keys(pages).some(function (page) { return pages[page].ids.indexOf(value.slice(1)) !== -1; })) { report(file, 0, value + ' is in no page'); }
      });
    }
  }

  function checkPage(file) {
    var page = pages[file], address = addressOf(file), policy = policyFor(address);
    var weight = compressedSize(file), h1 = 0, meta = {}, canonical = null, language = '';

    page.tags.forEach(function (tag) {
      var a = tag.attributes, source = a.src || a.href, external;
      if (tag.name === 'h1') { h1++; }
      if (tag.name === 'meta' && a.name) { meta[a.name] = (meta[a.name] ? meta[a.name] + ', ' : '') + a.content; }
      if (tag.name === 'link' && a.rel === 'canonical') { canonical = a.href; }
      if (tag.name === 'html') { language = a.lang || ''; }
      if (tag.name === 'html' && !a.lang) { report(file, tag.line, '<html> has no lang'); }
      // The scripts and the style sheets choose their texts by the language of the page.
      if (tag.name === 'html' && a.lang && /^es\//.test(file) !== (a.lang === 'es')) { report(file, tag.line, 'the Spanish pages, and only them, are in es/: this one says lang="' + a.lang + '"'); }
      if (tag.name === 'img' && !('alt' in a && a.width && a.height)) { report(file, tag.line, 'an image needs alt, width and height'); }

      [a.href, a.src].forEach(function (value) { if (value !== undefined) { checkLink(file, tag.line, value, address); } });

      // What the Content-Security-Policy of _headers would block without the page showing any error.
      if (tag.name === 'script' && a.type === 'application/ld+json') {
        try { JSON.parse(tag.text); } catch (error) { report(file, tag.line, 'structured data: ' + error.message); }
      } else if (tag.name === 'script' && !a.src && !allows(policy, 'script-src', "'unsafe-inline'")) {
        report(file, tag.line, 'the security policy blocks a script written in the page: move it to a file');
      }
      if ((tag.name === 'style' || 'style' in a) && !allows(policy, 'style-src', "'unsafe-inline'")) {
        report(file, tag.line, 'the security policy blocks styles written in the page: move them to a style sheet');
      }
      Object.keys(a).forEach(function (name) {
        if (/^on/.test(name) && !allows(policy, 'script-src', "'unsafe-inline'")) { report(file, tag.line, 'the security policy blocks ' + name + ': use addEventListener'); }
      });
      external = tag.name === 'script' ? 'script-src' : tag.name === 'img' ? 'img-src' : tag.name === 'link' && a.rel === 'stylesheet' ? 'style-src' : null;
      if (external && source && URL.canParse(source, SITE + address)) {
        var url = new URL(source, SITE + address);
        if (url.origin !== SITE) {
          if (!allows(policy, external, url.origin)) { report(file, tag.line, 'the security policy blocks ' + url.href); }
        } else if (tag.name !== 'img' && byAddress[url.pathname]) { weight += compressedSize(byAddress[url.pathname]); }
      }
    });

    if (weight / 1024 > MAX_WEIGHT) { report(file, 0, 'loads ' + Math.round(weight / 1024) + ' KB of HTML, CSS and JavaScript, and the limit is ' + MAX_WEIGHT + ' (MAX_WEIGHT in tools/check-site.js)'); }
    if (!page.title) { report(file, 0, 'has no title'); }
    if (!meta.viewport) { report(file, 0, 'has no viewport'); }
    if (h1 !== 1) { report(file, 0, 'has ' + h1 + ' <h1>, and should have one'); }

    var listed = sitemap.indexOf(SITE + address) !== -1;
    if (/noindex/.test(meta.robots)) {
      if (listed) { report(file, 0, 'is in sitemap.xml, but it asks search engines not to index it'); }
      return;
    }
    if (!listed) { report(file, 0, 'is not in sitemap.xml'); }
    if (!URL.canParse(canonical) || new URL(canonical).href !== SITE + address) { report(file, 0, 'has the canonical address ' + canonical + ', and it should be ' + SITE + address); }
    if (!meta.description || meta.description.length > 160) { report(file, 0, 'needs a description of 160 characters at most, and has ' + (meta.description || '').length); }

    // The copies of the page in other languages (<link rel="alternate" hreflang>). The page names itself
    // among them, each copy names the same ones, and the language link of the header leads to one of
    // them: search engines ignore the copies of a page that do not agree.
    var copies = copiesOf(file), codes = Object.keys(copies);
    if (!codes.length) { return; }
    if (!sameAddress(copies[language], canonical)) { report(file, 0, 'names its copies in other languages, but not itself as hreflang="' + language + '"'); }
    var compared = {};
    codes.forEach(function (code) {
      var copy = URL.canParse(copies[code]) && byAddress[new URL(copies[code]).pathname];
      if (!copy || !pages[copy] || copy === file || compared[copy]) { return; }
      compared[copy] = true;
      var theirs = copiesOf(copy);
      if (Object.keys(theirs).length !== codes.length || codes.some(function (other) { return !sameAddress(theirs[other], copies[other]); })) {
        report(file, 0, 'and ' + copy + ' do not name the same copies in other languages (hreflang)');
      }
    });
    page.tags.forEach(function (tag) {
      var a = tag.attributes;
      if (a['class'] !== 'site-lang') { return; }
      if (!URL.canParse(a.href, SITE + address) || !sameAddress(new URL(a.href, SITE + address).href, copies[a.hreflang])) {
        report(file, tag.line, 'the language link goes to ' + a.href + ', and ' + (copies[a.hreflang] ? 'the copy with hreflang="' + a.hreflang + '" is ' + copies[a.hreflang] : 'the page names no copy with hreflang="' + a.hreflang + '"'));
      }
    });
  }

  // "https://okzgn.com" and "https://okzgn.com/" are the same address.
  function sameAddress(one, other) { return URL.canParse(one) && URL.canParse(other) && new URL(one).href === new URL(other).href; }

  function copiesOf(file) {
    var copies = {};
    pages[file].tags.forEach(function (tag) {
      var a = tag.attributes;
      if (tag.name === 'link' && a.rel === 'alternate' && a.hreflang) { copies[a.hreflang] = a.href; }
    });
    return copies;
  }

  // A link inside the site must go to a published file and, with a "#", to an id written in it.
  function checkLink(file, line, value, address) {
    if (DEMO_LINKS.indexOf(value) !== -1) { return; }
    var url, target, id;
    try {
      url = new URL(value, SITE + (address || '/' + file));
      if (url.origin !== SITE) { return; }
      target = byAddress[decodeURIComponent(url.pathname)];
      id = decodeURIComponent(url.hash.slice(1));
    } catch (error) { report(file, line, value + ' is not a valid address'); return; }
    links++;

    if (!target) { report(file, line, value + (byAddress[url.pathname + '/'] ? ' needs a "/" at the end' : ' does not exist')); return; }
    if (!id) { return; }
    var ids = pages[target] ? pages[target].ids : (read(target).match(/ id="[^"]*/g) || []).map(function (text) { return text.slice(5); });
    if (ids.indexOf(id) === -1) { report(file, line, value + ' goes to a place that ' + target + ' does not have'); }
  }
}

// The tags of a page, its title and its ids. It reports the tags that are not closed and the repeated ids.
function parse(html, report) {
  var page = { title: ((html.match(/<title>([^<]*)/) || [])[1] || '').trim(), tags: [], ids: [] };
  var finder = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  var open = [], seen = {}, line = 1, from = 0, match;

  while ((match = finder.exec(html))) {
    line += html.slice(from, match.index).split('\n').length - 1;
    from = match.index;
    if (!match[2]) { continue; }

    var name = match[2].toLowerCase();
    if (match[1]) {
      for (var i = open.length - 1; i >= 0 && open[i].name !== name; i--) { /* up to the tag that it closes */ }
      if (i < 0) { report(line, '</' + name + '> closes nothing'); continue; }
      open.splice(i).slice(1).forEach(notClosed);
      continue;
    }

    var tag = { name: name, line: line, attributes: attributesOf(match[3]), text: '' };
    page.tags.push(tag);
    if ('id' in tag.attributes) {
      if (seen['#' + tag.attributes.id]) { report(line, 'the id "' + tag.attributes.id + '" is repeated'); }
      seen['#' + tag.attributes.id] = true;
      page.ids.push(tag.attributes.id);
    }
    if (VOID_TAGS.test(name) || /\/$/.test(match[3])) { continue; }
    if (name === 'script' || name === 'style') {
      // What is inside is not HTML.
      var end = html.indexOf('</' + name, finder.lastIndex);
      tag.text = html.slice(finder.lastIndex, end);
      finder.lastIndex = html.indexOf('>', end) + 1;
      continue;
    }
    open.push(tag);
  }
  open.forEach(notClosed);
  return page;

  function notClosed(tag) { report(tag.line, '<' + tag.name + '> is not closed'); }
}

function attributesOf(text) {
  var attributes = {}, finder = /([^\s=\/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g, match;
  while ((match = finder.exec(text))) {
    attributes[match[1].toLowerCase()] = (match[2] || match[3] || match[4] || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }
  return attributes;
}

function read(file) { return fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n'); }

function compressedSize(file) {
  var options = { params: {} };
  options.params[zlib.constants.BROTLI_PARAM_QUALITY] = 4;
  return zlib.brotliCompressSync(Buffer.from(read(file)), options).length;
}

/* ---------------------------------------------------------------- What Cloudflare publishes */

// Every file of the folder that .assetsignore does not leave out.
function publishedFiles(folder) {
  var files = [];
  fs.readdirSync(path.join(ROOT, folder || '.'), { withFileTypes: true }).forEach(function (entry) {
    var file = (folder || '') + entry.name;
    if (isPrivate(file)) { return; }
    if (entry.isDirectory()) { files = files.concat(publishedFiles(file + '/')); } else { files.push(file); }
  });
  return files;
}

// .assetsignore has the syntax of .gitignore: the last rule that matches decides, and nothing inside a
// folder that is left out can be published.
function isPrivate(file) {
  if (file === '_headers') { return true; } // Cloudflare reads this one itself
  isPrivate.rules = isPrivate.rules || linesOf('.assetsignore').map(function (line) {
    var pattern = line.replace(/^!/, '').trim();
    return {
      keep: line.charAt(0) === '!',
      expression: toExpression(pattern.replace(/^\/|\/$/g, ''), pattern.indexOf('/') === -1 ? '(.*/)?' : '', '[^/]*')
    };
  });

  return file.split('/').some(function (name, i, names) {
    var part = names.slice(0, i + 1).join('/'), left = false;
    isPrivate.rules.forEach(function (rule) { if (rule.expression.test(part)) { left = !rule.keep; } });
    return left;
  });
}

// Cloudflare serves about/index.html as /about/ and about/page.html as /about/page.
function addressOf(file) { return '/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''); }

// The headers that _headers gives to an address, read as Cloudflare does: patterns in alphabetical order,
// "! Name" removes a header, and a repeated one is joined with a comma.
function headersFor(address) {
  if (!headersFor.rules) {
    headersFor.rules = {};
    var pattern;
    linesOf('_headers').forEach(function (line) {
      if (/^\S/.test(line)) { pattern = line.trim(); headersFor.rules[pattern] = []; }
      else { headersFor.rules[pattern].push(line.trim()); }
    });
  }

  var headers = {};
  Object.keys(headersFor.rules).sort().forEach(function (pattern) {
    if (!toExpression(pattern, '', '.*').test(address)) { return; }
    headersFor.rules[pattern].forEach(function (line) {
      if (line.charAt(0) === '!') { delete headers[line.slice(1).trim().toLowerCase()]; return; }
      var name = line.slice(0, line.indexOf(':')).toLowerCase(), value = line.slice(line.indexOf(':') + 1).trim();
      headers[name] = name in headers ? headers[name] + ', ' + value : value;
    });
  });
  return headers;
}

function policyFor(address) {
  var policy = {};
  (headersFor(address)['content-security-policy'] || '').split(';').forEach(function (directive) {
    var words = directive.trim().split(/\s+/);
    policy[words[0]] = words.slice(1);
  });
  return policy;
}

function allows(policy, directive, source) {
  var sources = policy[directive] || policy['default-src'];
  return !sources || sources.indexOf(source) !== -1;
}

function linesOf(file) { return read(file).split('\n').filter(function (line) { return line.trim() && line.charAt(0) !== '#'; }); }

function toExpression(pattern, before, star) {
  return new RegExp('^' + before + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, star) + '$');
}
