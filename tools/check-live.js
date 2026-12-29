/* Compares the published site with this folder: the same files, the headers of _headers, and nothing
   private in sight. It only reads (Node.js 22 or later, nothing to install):

     node tools/check-live.js                          okzgn.com
     node tools/check-live.js --wait                   the same, giving Cloudflare up to ten minutes to publish
     node tools/check-live.js http://localhost:8787    the copy that "npm start" serves on this computer
*/

var fs = require('fs');
var path = require('path');
var site = require('./check-site.js');

var ROOT = path.join(__dirname, '..');
var options = process.argv.slice(2);
var wait = options.indexOf('--wait') !== -1;
var BASE = (options.filter(function (option) { return /^https?:/.test(option); })[0] || site.site).replace(/\/$/, '');
var DEADLINE = Date.now() + (wait ? 10 * 60 * 1000 : 0);

// The title of the 404 page, to tell it from an error of Cloudflare. Cloudflare answers with the nearest
// 404.html up the folders, so an address under /es/ gets the Spanish one.
function notFoundPage(address) { return /^\/es\//.test(address) ? 'es/404.html' : '404.html'; }
function notFoundTitle(address) { return /<title>([^<]*)/.exec(site.read(notFoundPage(address)))[0]; }

attempt();

function attempt() {
  check().then(function (problems) {
    if (problems.length && Date.now() < DEADLINE) { tryAgain(problems.length + ' differences, probably because the new version is not published yet.'); return; }
    problems.forEach(function (problem) { console.error(problem); });
    console.log(BASE + ': ' + (problems.length ? problems.length + ' problems.' : 'the same files and headers as this folder, and nothing private in sight.'));
    if (problems.length) { process.exitCode = 1; }
  }, function (error) {
    // Waiting does not help when Cloudflare takes this computer for a robot, as it does with those of GitHub.
    if (!error.challenge && Date.now() < DEADLINE) { tryAgain(error.message + '.'); return; }
    console.error('Nothing could be checked. ' + error.message + (error.cause ? ' (' + error.cause.message + ')' : ''));
    process.exitCode = 1;
  });
}

function tryAgain(reason) {
  console.log(reason + ' Trying again in 20 seconds.');
  setTimeout(attempt, 20 * 1000);
}

function check() {
  var problems = [];
  var tasks = site.publishedFiles().map(function (file) {
    return function () { return checkFile(file, problems); };
  }).concat(site.privateFiles.concat('this-page-does-not-exist', 'es/this-page-does-not-exist').map(function (file) {
    return function () { return checkHidden('/' + file.replace(/index\.html$/, ''), problems); };
  }));

  // Six at a time.
  function next() { var task = tasks.shift(); return task ? task().then(next) : null; }
  return Promise.all([1, 2, 3, 4, 5, 6].map(next)).then(function () { return problems.sort(); });
}

function checkFile(file, problems) {
  var address = site.addressOf(file);
  return get(address).then(function (answer) {
    if (answer.status !== 200) { problems.push(address + ' answers ' + answer.status); return; }
    if (!sameContent(file, answer.body)) { problems.push(address + ' is not the same as ' + file); }

    var expected = site.headersFor(address);
    Object.keys(expected).forEach(function (name) {
      var value = answer.headers.get(name);
      if (value !== expected[name]) { problems.push(address + ' has "' + name + ': ' + value + '" instead of "' + expected[name] + '"'); }
    });
  });
}

function checkHidden(address, problems) {
  return get(address).then(function (answer) {
    if (answer.status !== 404) { problems.push(address + ' answers ' + answer.status + ' instead of 404'); }
    else if (answer.body.toString('utf8').indexOf(notFoundTitle(address)) === -1) { problems.push(address + ' does not show the page of ' + notFoundPage(address)); }
  });
}

// Text is compared without regard to the line endings, which change on Windows. In the pages, Cloudflare
// adds its analytics and its robot check just before </body>.
function sameContent(file, body) {
  if (!/\.(html|css|js|json|svg|xml|txt)$/.test(file)) { return body.equals(fs.readFileSync(path.join(ROOT, file))); }
  var text = site.read(file), live = body.toString('utf8').replace(/\r\n/g, '\n'), end = text.lastIndexOf('</body>');
  if (!/\.html$/.test(file) || end === -1) { return live === text; }
  return live.slice(0, end) === text.slice(0, end) && live.slice(end - text.length) === text.slice(end);
}

function get(address) {
  return fetch(BASE + address, { redirect: 'manual', headers: { 'User-Agent': 'check-live' }, signal: AbortSignal.timeout(30000) }).then(function (response) {
    if (response.headers.get('cf-mitigated') === 'challenge') {
      var error = new Error('Cloudflare asks this computer to prove that it is not a robot: try on another one.');
      error.challenge = true;
      throw error;
    }
    return response.arrayBuffer().then(function (body) {
      return { status: response.status, headers: response.headers, body: Buffer.from(body) };
    });
  });
}
