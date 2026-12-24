document.addEventListener('DOMContentLoaded', function () {
  // Without highlight.js the code reads the same, in one color.
  if (!window.hljs) { return; }
  hljs.configure({ cssSelector: 'pre code, .inline-code' });
  hljs.highlightAll();
});
