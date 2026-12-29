/* All open source projects. The page ships a copy of the list (written by tools/update-projects.js), so
   it can be read at once and without JavaScript. This script brings it up to date with the public
   repositories from the GitHub API, cached in localStorage.

   The same script serves the English page and the Spanish one (/es/): it writes in the language of the
   page, and the Spanish page gives it the Spanish text of the descriptions (its texts.js). */

var
  PROJECTS_URL = 'https://api.github.com/users/okzgn/repos?sort=pushed&per_page=100',
  PROJECTS_CACHE_KEY = 'okzgn-projects-v3',
  PROJECTS_CACHE_TTL = 86400000, // 24 h for a good response
  PROJECTS_ERROR_TTL = 600000,   // 10 min for an error
  PROJECTS_TEXTS = {
    en: {
      modern: 'Modern Projects',
      old: 'Old Projects',
      total: 'Total:',
      notice: 'GitHub did not respond, so this is the last saved copy of the list.'
    },
    es: {
      modern: 'Proyectos modernos',
      old: 'Proyectos antiguos',
      total: 'Total:',
      notice: 'GitHub no respondió, así que esta es la última copia guardada de la lista.'
    }
  },
  // The page a list is written for: its language and, in Spanish, the texts of the descriptions. In the
  // browser it is the page itself; Node.js says which one with each call.
  PROJECTS_PAGE = typeof document !== 'undefined'
    ? { lang: document.documentElement.lang, descriptions: window.OKZGN_PROJECT_DESCRIPTIONS }
    : { lang: 'en' };

// The browser runs this file on the page; Node.js loads it to write the page's copy with the same rules.
if (typeof document !== 'undefined') { initProjects(); }
if (typeof module === 'object' && module.exports) {
  module.exports = { url: PROJECTS_URL, group: groupProjects, topics: visibleTopics, html: projectsHtml, describe: projectDescription, fingerprint: fingerprint };
}

function projectsTexts(page) { return PROJECTS_TEXTS[page.lang] || PROJECTS_TEXTS.en; }

// The script is deferred, so the list is already in the page. A cached list goes in right away, before
// main_commons.js builds the table of contents.
function initProjects() {
  var
    container = document.querySelector('.projects-container'),
    notice = document.querySelector('.projects-response');

  if (!container || !notice) { return; }

  container.addEventListener('click', toggleDescription);
  container.addEventListener('keydown', toggleDescription);

  function show(cache) {
    if (cache.projects) { showProjects(container, cache.projects); return; }
    notice.textContent = projectsTexts(PROJECTS_PAGE).notice;
  }

  var cache = readProjectsCache();
  if (cache) { show(cache); return; }
  if (!window.fetch) { return; }

  fetch(PROJECTS_URL).then(function (response) {
    if (!response.ok) { throw new Error('HTTP ' + response.status); }
    return response.json();
  }).then(function (repos) {
    // Only the fields the list shows, not the whole API payload (about 150 KB for 30 repositories).
    var projects = repos.map(function (repo) {
      return {
        name: repo.name,
        html_url: repo.html_url,
        language: repo.language,
        topics: repo.topics,
        description: repo.description
      };
    });
    if (!projects.length) { throw new Error('Empty list'); }
    return { projects: projects };
  }).catch(function () {
    return { error: true };
  }).then(function (result) {
    writeProjectsCache(result, result.error ? PROJECTS_ERROR_TTL : PROJECTS_CACHE_TTL);
    show(result);
  });
}

// Returns the cached result while it is fresh; an expired one is removed. So is what older versions of
// this cache left behind, known by its names: any other entry of localStorage belongs to someone else.
function readProjectsCache() {
  try {
    Object.keys(localStorage).forEach(function (key) {
      if (key !== PROJECTS_CACHE_KEY && /^(okzgn-projects-|all-oss-projects)/.test(key)) { localStorage.removeItem(key); }
    });

    var cache = JSON.parse(localStorage.getItem(PROJECTS_CACHE_KEY) || 'null');
    if (cache && cache.expires > Date.now()) { return cache; }
    localStorage.removeItem(PROJECTS_CACHE_KEY);
  }
  catch (e) {}
  return null;
}

function writeProjectsCache(result, ttl) {
  try {
    localStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify({ expires: Date.now() + ttl, projects: result.projects, error: result.error }));
  }
  catch (e) {}
}

// Puts a list in the page. It stays as it is when nothing changed, or when the visitor is already
// reading it: moving the cards then would lose their place, and the next visit shows the new list.
function showProjects(container, projects) {
  var fresh = document.createElement('div');
  fresh.innerHTML = projectsHtml(projects);

  if (fresh.textContent.trim() === container.textContent.trim() || container.getBoundingClientRect().top < 0) { return; }
  container.innerHTML = fresh.innerHTML;

  if (typeof window['_TOC_OBSERVER_RESET'] === 'function') { window['_TOC_OBSERVER_RESET'](); }
}

// Click, Enter or Space on a description shows all of it or cuts it again.
function toggleDescription(event) {
  var description = event.target.closest('.description');
  if (!description || (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ')) { return; }

  event.preventDefault();
  description.setAttribute('aria-expanded', description.classList.toggle('collapsed') ? 'false' : 'true');
}

// Splits the repositories in the two blocks of the list. A repository without topics is a modern one.
function groupProjects(repos, page) {
  var texts = projectsTexts(page || PROJECTS_PAGE);

  function has(repo, topic) { return (repo.topics || []).indexOf(topic) !== -1; }

  repos = repos.filter(function (repo) { return !has(repo, 'website'); });
  return [
    { id: 'modern-projects', title: texts.modern, projects: repos.filter(function (repo) { return !has(repo, 'software-preservation'); }) },
    { id: 'old-projects', title: texts.old, projects: repos.filter(function (repo) { return has(repo, 'software-preservation'); }) }
  ];
}

// The topics to show: all but the one that repeats the language.
function visibleTopics(repo) {
  return (repo.topics || []).filter(function (topic) { return topic !== (repo.language || '').toLowerCase(); }).reverse();
}

// Some descriptions on GitHub are in English and others in Spanish. Three words that only Spanish uses
// are enough to tell.
function isSpanish(text) {
  return (text.toLowerCase().match(/\b(de|del|el|la|los|una|en|con|para|por|y)\b/g) || []).length > 2;
}

// A short fingerprint of a text, to know whether a description is still the one that was translated.
function fingerprint(text) {
  var hash = 5381;
  for (var i = 0; i < text.length; i++) { hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0; }
  return hash.toString(36);
}

// The description of a repository for a page. The Spanish page has a Spanish text for the descriptions
// that GitHub has in English, each with the fingerprint of the description it translates: it is used
// while GitHub still has that description. Otherwise the description is the one of GitHub, and when it
// is not in the language of the page it is marked with its own, so that screen readers pronounce it well.
function projectDescription(repo, page) {
  var
    text = (repo.description || '').trim(),
    translation = (page.descriptions || {})[repo.name],
    language = isSpanish(text) ? 'es' : 'en';

  if (translation && translation[0] === fingerprint(text)) { return { text: translation[1], lang: '' }; }
  return { text: text, lang: !text || language === (page.lang === 'es' ? 'es' : 'en') ? '' : language };
}

function projectsHtml(repos, page) {
  page = page || PROJECTS_PAGE;
  var texts = projectsTexts(page);

  function escape(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function card(repo) {
    var description = projectDescription(repo, page);
    return '<li class="inset-card">'
      + '<h3 id="' + escape(repo.name) + '" class="title"><a class="link pill-link" href="' + escape(repo.html_url) + '" target="_blank" rel="noopener noreferrer"><span>' + escape(repo.name) + '</span></a></h3>'
      + (description.text ? '<span' + (description.lang ? ' lang="' + description.lang + '"' : '') + ' tabindex="0" role="button" aria-expanded="false" class="description badge-marker collapsed">' + escape(description.text) + '</span>' : '')
      + '<div class="details">'
      + (repo.language ? '<code class="tag language">' + escape(repo.language) + '</code>' : '')
      + visibleTopics(repo).map(function (topic) { return '<code class="tag topic">' + escape(topic) + '</code>'; }).join('')
      + '</div></li>';
  }

  return groupProjects(repos, page).map(function (group) {
    return '<h2 id="' + group.id + '">' + group.title + '</h2><strong class="total">' + texts.total + '<b>' + group.projects.length + '</b></strong>\n'
      + '<ul class="projects-list">\n' + group.projects.map(card).join('\n') + '\n</ul>';
  }).join('\n<hr>\n');
}
