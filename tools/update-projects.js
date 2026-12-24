/* Writes the current GitHub repositories into the projects page: the list that search engines and
   visitors without JavaScript read, and its structured data. It uses the same request, groups and
   markup as the page's own script. Run it before publishing (Node.js 18 or later, nothing to install):

     node tools/update-projects.js
*/

var fs = require('fs');
var path = require('path');
var projects = require('../projects/all-open-source-projects/main.js');

var PAGE = path.join(__dirname, '../projects/all-open-source-projects/index.html');

fetch(projects.url, { headers: { 'User-Agent': 'update-projects' } }).then(function (response) {
  if (!response.ok) { throw new Error('GitHub answered HTTP ' + response.status); }
  return response.json();
}).then(function (repos) {
  var file = fs.readFileSync(PAGE, 'utf8');
  var page = file.replace(/\r\n/g, '\n');
  var groups = projects.group(repos);
  var all = groups[0].projects.concat(groups[1].projects);
  if (!all.length) { throw new Error('GitHub returned no projects'); }

  page = replaceBetween(page, '<!-- projects:start -->', '<!-- projects:end -->', '\n' + projects.html(repos) + '\n');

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
          description: (repo.description || '').trim() || undefined,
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
  if (page !== file) { fs.writeFileSync(PAGE, page); }
  console.log(all.length + ' projects (' + groups.map(function (group) { return group.projects.length + ' ' + group.title; }).join(', ') + '): ' + (page === file ? 'the page was already up to date.' : 'page updated.'));
}).catch(function (error) {
  console.error('The page was not changed. ' + error.message);
  process.exitCode = 1;
});

function replaceBetween(text, start, end, content) {
  var from = text.indexOf(start), to = text.indexOf(end);
  if (from === -1 || to < from) { throw new Error('Missing ' + start + ' or ' + end + ' in ' + PAGE); }
  return text.slice(0, from + start.length) + content + text.slice(to);
}
