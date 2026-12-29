/* Writes the current GitHub repositories into the projects page and into its Spanish copy: the list that
   search engines and visitors without JavaScript read, and its structured data. It uses the same request,
   groups and markup as the page's own script. Run it before publishing (Node.js 18 or later, nothing to
   install):

     node tools/update-projects.js

   The Spanish page shows the Spanish text of the descriptions that GitHub has in English
   (es/projects/all-open-source-projects/texts.js). The ones that have none yet are listed at the end.
*/

var fs = require('fs');
var path = require('path');
var projects = require('../projects/all-open-source-projects/main.js');

var TEXTS = 'es/projects/all-open-source-projects/texts.js';
var PAGES = [
  { file: 'projects/all-open-source-projects/index.html', lang: 'en' },
  { file: 'es/projects/all-open-source-projects/index.html', lang: 'es', descriptions: require('../' + TEXTS) }
];

fetch(projects.url, { headers: { 'User-Agent': 'update-projects' } }).then(function (response) {
  if (!response.ok) { throw new Error('GitHub answered HTTP ' + response.status); }
  return response.json();
}).then(function (repos) {
  var groups = projects.group(repos);
  var all = groups[0].projects.concat(groups[1].projects);
  if (!all.length) { throw new Error('GitHub returned no projects'); }

  // Every page is read and checked before any of them is written.
  var changed = PAGES.map(function (page) { return update(page, repos); }).filter(function (write) { return write; });
  changed.forEach(function (write) { write(); });

  console.log(all.length + ' projects (' + groups.map(function (group) { return group.projects.length + ' ' + group.title; }).join(', ') + '): '
    + (changed.length ? changed.length + ' of ' + PAGES.length + ' pages updated.' : 'the pages were already up to date.'));

  PAGES.forEach(function (page) {
    if (!page.descriptions) { return; }
    var pending = all.filter(function (repo) { return projects.describe(repo, page).lang; });
    if (!pending.length) { return; }
    console.log('\nWithout a text in the language of ' + page.file + ', so shown as GitHub has them. Write each one in ' + TEXTS + ' with its fingerprint:');
    pending.forEach(function (repo) { console.log('  ' + repo.name + ': ' + projects.fingerprint(repo.description.trim())); });
  });
}).catch(function (error) {
  console.error('The pages were not changed. ' + error.message);
  process.exitCode = 1;
});

// Returns the function that writes the page with the list of today, or nothing when the page already has it.
function update(target, repos) {
  var full = path.join(__dirname, '..', target.file);
  var file = fs.readFileSync(full, 'utf8');
  var page = file.replace(/\r\n/g, '\n');
  var groups = projects.group(repos, target);
  var all = groups[0].projects.concat(groups[1].projects);

  page = replaceBetween(page, '<!-- projects:start -->', '<!-- projects:end -->', '\n' + projects.html(repos, target) + '\n', target.file);

  page = page.replace(/(<script type="application\/ld\+json">\n)([\s\S]*?)(\n\t<\/script>)/, function (match, open, json, close) {
    var data = JSON.parse(json);
    data.mainEntity.numberOfItems = all.length;
    data.mainEntity.itemListElement = all.map(function (repo, i) {
      return {
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'SoftwareSourceCode',
          name: repo.name,
          description: projects.describe(repo, target).text || undefined,
          codeRepository: repo.html_url,
          programmingLanguage: repo.language || undefined,
          keywords: projects.topics(repo).join(', ') || undefined
        }
      };
    });
    // "<" is written as \u003c so that no description can close the script element.
    return open + JSON.stringify(data, null, '\t').replace(/</g, '\\u003c').replace(/^/gm, '\t') + close;
  });

  if (file.indexOf('\r\n') !== -1) { page = page.replace(/\n/g, '\r\n'); }
  return page === file ? null : function () { fs.writeFileSync(full, page); };
}

function replaceBetween(text, start, end, content, file) {
  var from = text.indexOf(start), to = text.indexOf(end);
  if (from === -1 || to < from) { throw new Error('Missing ' + start + ' or ' + end + ' in ' + file); }
  return text.slice(0, from + start.length) + content + text.slice(to);
}
