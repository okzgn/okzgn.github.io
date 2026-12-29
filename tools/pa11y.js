/* Settings of the accessibility check: every page of the sitemap and the two 404 pages, with the rules of
   axe-core for WCAG 2.1 (levels A and AA). GitHub runs it after every push, once for each theme
   (.github/workflows/check.yml). To run it on this computer, while "npm start" serves the site:

     npx pa11y-ci@5.0.0 --config tools/pa11y.js

   The variable THEME=dark changes to the dark theme, on the screen of a phone.
*/

var fs = require('fs');
var path = require('path');

var SITE = 'http://127.0.0.1:8787';
var dark = process.env.THEME === 'dark';
var sitemap = fs.readFileSync(path.join(__dirname, '../sitemap.xml'), 'utf8');

module.exports = {
  urls: sitemap.match(/<loc>[^<]*/g).map(function (loc) {
    return SITE + new URL(loc.slice(5)).pathname;
  }).concat(SITE + '/this-page-does-not-exist', SITE + '/es/this-page-does-not-exist'),
  defaults: {
    runners: ['axe'],
    standard: 'WCAG2AA',
    // What the rules cannot decide by themselves, such as the contrast over a gradient, is not an error.
    levelCapWhenNeedsReview: 'notice',
    viewport: dark ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1280, height: 900 },
    chromeLaunchConfig: {
      args: ['--no-sandbox', '--force-prefers-reduced-motion', '--blink-settings=preferredColorScheme=' + (dark ? 0 : 1)]
    }
  }
};
