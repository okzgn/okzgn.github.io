![OKZGN Logo](okzgn_logo_desktop.svg)

# Applied AI, Platform & Software Engineering

**Architecting scalable, efficient systems, robust applications. Building tools, frameworks, infrastructure code. Providing high-performance technological solutions for businesses and enterprises.**

---

## Get in Touch

*   **[Contact Assistant (WhatsApp)](https://wa.me/593979522180)**
*   **[hello@okzgn.com](mailto:hello@okzgn.com)**

---

## Development

The site is plain HTML, CSS and JavaScript, without a build step. Every push to `main` is published by Cloudflare as it is, except what [.assetsignore](.assetsignore) leaves out. With [Node.js](https://nodejs.org) 22.19 or later:

| Command | What it does |
| --- | --- |
| `npm run check` | Looks for mistakes: files that should not be public, broken links, code that the security policy would block, pages that are too heavy... Cloudflare runs it before publishing and, if it finds one, okzgn.com stays as it was. |
| `npm run check:live` | Compares okzgn.com with this folder: same files, same headers and nothing private in sight. |
| `npm ci` and `npm start` | Serve the site at `http://localhost:8787` as Cloudflare does. |
| `npm run projects` | Updates the list of open source projects with the current data of GitHub. |

GitHub repeats these checks after every push, together with the HTML standard and accessibility (WCAG 2.1 AA), and sends an email if one fails: see [check.yml](.github/workflows/check.yml).

**Supported browsers:** the pages may use what is [Baseline Widely available](https://web.dev/baseline), that is, what all the main browsers have had for two and a half years. Older browsers get the same content with simpler colors (end of [style_commons.css](style_commons.css)).

**Wrangler**, the tool that publishes the site, stays at the version written in `package.json` until someone updates it: `npm install --save-dev --save-exact wrangler@latest`, then `npm start` to see that everything still works.

---

*2026 &copy; [OKZGN](https://okzgn.com). All rights reserved.*
