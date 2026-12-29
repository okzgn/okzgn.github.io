document.addEventListener('DOMContentLoaded', function () {
  var
    UP_OFFSET = 480,
    reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    // What this script writes, in the language of the page (<html lang>). The Spanish pages are in /es/.
    LABELS = {
      en: {
        openNavigation: 'Open navigation',
        closeNavigation: 'Close navigation',
        copied: 'Copied',
        copyFailed: 'Copy failed',
        openMenu: 'Open menu',
        closeMenu: 'Close menu'
      },
      es: {
        openNavigation: 'Abrir navegación',
        closeNavigation: 'Cerrar navegación',
        copied: 'Copiado',
        copyFailed: 'No se pudo copiar',
        openMenu: 'Abrir menú',
        closeMenu: 'Cerrar menú'
      }
    },
    labels = LABELS[document.documentElement.lang] || LABELS.en;

  initHeader();
  initBackToTop();
  initCopyButtons();
  initToc();
  initReveal();
  initSpotlight();
  initFooterYear();

  // Entrance on scroll: blocks below the fold fade and rise in as they enter the viewport (the .reveal
  // rules in style_commons.css). Blocks that enter together follow each other 60 ms apart. Whatever is
  // already on screen when the page loads is left as it is, so nothing flickers.
  function initReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) { return; }

    var
      targets = document.querySelectorAll('.section-head, .card-grid > li, .service-group > h2:not(.visually-hidden), .billing-switch, .service-group > p, .category > h3, .category > p, .service-card, .category-cta, .contact-grid > .card'),
      viewport = window.innerHeight,
      revealObserver = new IntersectionObserver(function (entries) {
        var order = 0;
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) { return; }
          entry.target.style.setProperty('--reveal-delay', (Math.min(order++, 6) * 60) + 'ms');
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -6% 0px' });

    Array.prototype.forEach.call(targets, function (target) {
      if (target.getBoundingClientRect().top < viewport) { return; }
      target.classList.add('reveal');
      revealObserver.observe(target);
    });
  }

  // Pointer light on cards: tracks the mouse over a card and hands its position to the CSS
  // (--spot-x and --spot-y, read by the card's ::after in style_commons.css).
  function initSpotlight() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) { return; }

    var last = null, ticking = false;

    function update() {
      ticking = false;
      var card = last.target && last.target.closest ? last.target.closest('.card-hover, .service-card') : null;
      if (!card) { return; }

      var rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', (last.clientX - rect.left) + 'px');
      card.style.setProperty('--spot-y', (last.clientY - rect.top) + 'px');
    }

    document.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') { return; }
      last = event;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
  }

  // Site header: clear while the page rests at the top, frosted once it scrolls (.scrolled); mobile
  // menu, and the current section on the landing.
  function initHeader() {
    var header = document.querySelector('.site-header');
    if (!header) { return; }

    var
      toggle = header.querySelector('.site-menu-toggle'),
      lead = document.querySelector('main > :first-child'),
      topLimit = 8,
      ticking = false;

    // The bar stays clear for half of the top padding of the page's first block (the hero), so it
    // frosts before the title slides under it. The padding follows the viewport width.
    function measure() {
      var pad = lead ? parseFloat(window.getComputedStyle(lead).paddingTop) : 0;
      topLimit = Math.max(8, Math.round((pad || 0) / 2));
    }

    function update() {
      header.classList.toggle('scrolled', window.scrollY > topLimit);
      ticking = false;
    }

    function request() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }

    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', function () {
      measure();
      request();
    }, { passive: true });
    measure();
    update();

    function setOpen(open) {
      header.classList.toggle('open', open);
      if (toggle) {
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? labels.closeNavigation : labels.openNavigation);
      }
    }

    if (toggle) {
      toggle.addEventListener('click', function () {
        setOpen(!header.classList.contains('open'));
      });
    }

    header.addEventListener('click', function (event) {
      if (event.target.closest('.site-nav a')) { setOpen(false); }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && header.classList.contains('open')) {
        setOpen(false);
        if (toggle) { toggle.focus(); }
      }
    });

    document.addEventListener('click', function (event) {
      if (header.classList.contains('open') && !header.contains(event.target)) { setOpen(false); }
    });

    // The language link leads to this page in the other language. Both have the same sections under the
    // same ids, so it also leads to the section that is open here, if any.
    var languageLink = header.querySelector('.site-lang');
    if (languageLink) {
      var languageHref = languageLink.getAttribute('href');
      ['pointerdown', 'click'].forEach(function (type) {
        languageLink.addEventListener(type, function () {
          languageLink.setAttribute('href', languageHref + window.location.hash);
        });
      });
    }

    // Highlight the link of the section in view (same-page links only).
    var links = header.querySelectorAll('.site-nav a[href^="#"]');
    if (!links.length || !('IntersectionObserver' in window)) { return; }

    var sections = [];
    Array.prototype.forEach.call(links, function (link) {
      var section = document.getElementById(link.getAttribute('href').slice(1));
      if (section) { sections.push(section); }
    });

    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var hash = '#' + entry.target.id;
        Array.prototype.forEach.call(links, function (link) {
          var own = link.getAttribute('href') === hash;
          if (own && entry.isIntersecting) { link.setAttribute('aria-current', 'true'); }
          else if (own || entry.isIntersecting) { link.removeAttribute('aria-current'); }
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });

    sections.forEach(function (section) { sectionObserver.observe(section); });
  }

  // Floating back to top button, present on every page.
  function initBackToTop() {
    var upButton = document.getElementById('up'), ticking = false;
    if (!upButton) { return; }

    function update() {
      upButton.classList.toggle('show', window.scrollY > UP_OFFSET);
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();

    upButton.addEventListener('click', function (event) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  // Code blocks: the button copies the code of its block and says how it went. When the browser does not
  // let it, the code is left selected, ready to be copied by hand.
  function initCopyButtons() {
    Array.prototype.forEach.call(document.querySelectorAll('pre > button.copy'), function (button) {
      var code = button.parentElement.querySelector('code'), label = button.textContent, timer;

      function say(text) {
        button.textContent = text;
        clearTimeout(timer);
        timer = setTimeout(function () { button.textContent = label; }, 2000);
      }

      button.addEventListener('click', function () {
        var copy = navigator.clipboard ? navigator.clipboard.writeText(code.textContent) : Promise.reject();
        copy.then(function () { say(labels.copied); }, function () {
          window.getSelection().selectAllChildren(code);
          say(labels.copyFailed);
        });
      });
    });
  }

  // Footer: the year written in the HTML is the one of its last edit; once it has passed, the current one
  // takes its place.
  function initFooterYear() {
    var line = document.querySelector('.site-footer small');
    if (!line) { return; }
    line.textContent = line.textContent.replace(/\d{4}/, function (year) {
      return Math.max(year, new Date().getFullYear());
    });
  }

  // Table of contents built from the headings, with scroll-spy (subpages only).
  function initToc() {
    var
      nav = document.querySelector('.toc'),
      navTitle = document.querySelector('.nav-title'),
      menu = document.getElementById('menu'),
      mainTitle = document.querySelector('.main-title'),
      menuListContainer = document.querySelector('.toc .menu-list'),
      menuList = document.querySelector('.toc .menu-list ol'),
      sidebar = window.matchMedia ? window.matchMedia('(min-width: 1100px)') : { matches: false },
      points = document.querySelectorAll('main h2, main h3, main h4, main h5, main h6');

    if (!nav || !navTitle || !menu || !mainTitle || !menuListContainer || !menuList) { return; }

    var prevTitle = navTitle.textContent;
    mainTitle = mainTitle.textContent;

    function iterateByCond(elements, cond, mode) {
      var
        prev = true,
        next = false,
        _prev = [],
        _next = [],
        current;

      if (mode) {
        var i = elements.length;
        while (i--) {
          if (next) {
            _next.push(elements[i]);
          }

          if (cond.call(elements[i])) {
            prev = false;
            current = elements[i];
            next = true;
          }

          if (prev) {
            _prev.push(elements[i]);
          }
        }
      }
      else {
        for (var i = 0; i < elements.length; i++) {
          if (next) {
            _next.push(elements[i]);
          }

          if (cond.call(elements[i])) {
            prev = false;
            current = elements[i];
            next = true;
          }

          if (prev) {
            _prev.push(elements[i]);
          }
        }
      }

      if (!current) { return null; }
      return { prev: _prev, current: current, next: _next };
    }

    function observer(selector, showFn, hideFn) {
      if (typeof showFn != 'function' && typeof hideFn != 'function') {
        return;
      }

      // Thresholds every 2% of the visible ratio.
      var _thresholds = [];
      for (var threshold = 0; threshold <= 1; threshold += 0.02) {
        _thresholds.push(Number(threshold.toFixed(2)));
      }

      var
        _handlerElements = new WeakMap(),
        _handler = new IntersectionObserver(function (intersections) {

        intersections.forEach(function (entry, index, array) {
          // The first observation has no previous position, so its direction stays unknown.
          if (!_handlerElements.has(entry.target)) {
            _handlerElements.set(entry.target, { x: entry.boundingClientRect.x, y: entry.boundingClientRect.y });
          }

          var
            previous = _handlerElements.get(entry.target),
            previousX = previous.x,
            previousY = previous.y,
            currentXDirection = 'unknown',
            currentYDirection = 'unknown',
            currentX = entry.boundingClientRect.x,
            currentY = entry.boundingClientRect.y;

          if (currentX < previousX) {
            currentXDirection = 'right';
          }
          else if (currentX > previousX) {
            currentXDirection = 'left';
          }

          if (currentY < previousY) {
            currentYDirection = 'down';
          }
          else if (currentY > previousY) {
            currentYDirection = 'up';
          }

          if (entry.isIntersecting) {
            var
              _index = entry.intersectionRect,
              _array = ((_index.width * _index.height) / (window.innerWidth * window.innerHeight));

              if (entry.intersectionRatio > 0.74 || _array > 0.74) {
                showFn.call(entry.target, currentXDirection, currentYDirection, 75, _index, entry);
              }
              else if (entry.intersectionRatio > 0.49 || _array > 0.49) {
                showFn.call(entry.target, currentXDirection, currentYDirection, 50, _index, entry);
              }
              else if (entry.intersectionRatio > 0.24 || _array > 0.24) {
                showFn.call(entry.target, currentXDirection, currentYDirection, 25, _index, entry);
              }
              else {
                hideFn.call(entry.target, currentXDirection, currentYDirection, entry);
              }
          }
          else {
            hideFn.call(entry.target, currentXDirection, currentYDirection, entry);
          }

          previousX = currentX;
          previousY = currentY;
          _handlerElements.set(entry.target, { x: previousX, y: previousY });
        });
      }, { threshold: _thresholds });

      var _elements = (typeof selector !== 'string' ? (typeof selector === 'object' && selector ? (selector.length ? selector : [selector]) : null) : document.querySelectorAll(selector));
      if (_elements) {
        _elements.forEach(function (element) {
          _handler.observe(element);
        });
      }

      return _handler;
    }

    // The collapsed bar shows the page title once the title block has scrolled away (not in the sidebar).
    function scrollOperation() {
      var state = false;

      function showOrHide() {
        var scroll = window.scrollY;
        if (scroll > 100 && !sidebar.matches) {
          navTitle.textContent = mainTitle;
        }
        else if (scroll < 80 || sidebar.matches) {
          navTitle.textContent = prevTitle;
        }

        state = false;
      }

      return function () {
        if (!state) {
          state = true;
          requestAnimationFrame(showOrHide);
        }
      }
    }

    function menuState(state) {
      return typeof state === 'undefined' ? (menu.getAttribute('aria-expanded') === 'false' ? false : true) : menu.setAttribute('aria-expanded', (state ? 'true' : 'false'));
    }

    function scrollSituate(scrollContainer, element) {
      clearTimeout(scrollSituate.timeout);
      scrollSituate.timeout = setTimeout(function () {
        var
          rectContainer = scrollContainer.getBoundingClientRect(),
          rectElement = element.getBoundingClientRect(),
          visibleDistance = rectElement.top - rectContainer.top,
          totalDistance = visibleDistance + scrollContainer.scrollTop;

        scrollContainer.scrollTo({ top: totalDistance });
      }, 100);
    }

    function menuOperation(event) {
      if (!menuState()) {
        menuState(true);
        menu.setAttribute('aria-label', labels.closeMenu);

        var selectedAnchors = iterateByCond(anchors, function () { return this.classList.contains('is-active'); });
        if (selectedAnchors) {
          scrollSituate(menuListContainer, selectedAnchors.current);
        }
        return nav.classList.add('expanded');
      }

      menuState(false);
      menu.setAttribute('aria-label', labels.openMenu);
      nav.classList.remove('expanded');
    }

    window.addEventListener('scroll', scrollOperation(), { passive: true });

    menu.addEventListener('click', menuOperation);

    // Headings that already lead to their own address: the list can be built again (_TOC_OBSERVER_RESET).
    var readyPoints = new WeakSet();

    // The item added last to the list, from which the next heading finds its place.
    var lastItem = null;

    // The id for a heading that has none in the HTML: its text, after the id of its parent heading. A
    // letter with an accent counts as the letter alone ("Visión" gives "vision").
    function createId(point) {
      var
        plain = point.textContent.normalize ? point.textContent.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : point.textContent,
        text = plain.replace(/['"()[\]]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase(),
        parents = menuList.querySelectorAll('.H' + (Number(point.tagName.slice(1)) - 1)),
        base = (parents.length ? parents[parents.length - 1].getAttribute('href').slice(1) + '-' : '') + text,
        id = base,
        count = 1;

      while (document.getElementById(id)) { id = base + '-' + count++; }
      return id;
    }

    // Makes the text of a heading a link to the heading itself, so its address can be opened, copied or
    // shared with the mouse and with the keyboard. A heading with a link of its own keeps only that one
    // (the projects). The title of a collapsible block (the services) is already a control and cannot
    // hold another: there, a click on the title opens the block and goes to its address.
    function linkPoint(point) {
      if (point.closest('summary')) {
        point.addEventListener('click', function () { window.location = '#' + point.id; });
        return;
      }
      if (point.querySelector('a')) { return; }

      var link = document.createElement('a');
      link.className = 'heading-link';
      link.href = '#' + point.id;
      while (point.firstChild) { link.appendChild(point.firstChild); }
      point.appendChild(link);
    }

    // Adds a heading to the list, inside the item of the section it belongs to. An id written in the HTML
    // is never changed, so links to it always work.
    function setPoint(point) {
      if (!point.id) { point.id = createId(point); }

      if (!readyPoints.has(point)) {
        readyPoints.add(point);
        linkPoint(point);
      }

      // Up from the last item to the first one of a higher rank ('H2' < 'H3').
      var section = lastItem;
      while (section && section.firstChild.className >= point.tagName) { section = section.parentNode.closest('li'); }
      var list = section ? section.querySelector('ol') || section.appendChild(document.createElement('ol')) : menuList;

      // Without a sign at either end ("¿...?", a final colon); a letter with an accent is not a sign.
      var visibleAnchor = point.textContent.replace(/^[^a-zA-Z0-9\u00C0-\u024F]|[^a-zA-Z0-9\u00C0-\u024F]$/g, '');
      var menuListItem = document.createElement('li');
      var menuListItemLink = document.createElement('a');
      menuListItemLink.className = point.tagName;
      menuListItemLink.href = '#' + point.id;
      menuListItemLink.textContent = visibleAnchor;
      menuListItem.appendChild(menuListItemLink);
      list.appendChild(menuListItem);
      lastItem = menuListItem;

      menuListItemLink.addEventListener('click', function () {
        if (menuState()) { menuOperation(); }
      });
    }

    points.forEach(setPoint);

    var anchors = document.querySelectorAll('.toc .menu-list a');
    if (!anchors.length) { return; }

    // The links of the sections already read are .is-active; the last of them is the section on screen.
    function setCurrentAnchor() {
      var read = iterateByCond(anchors, function () { return this.classList.contains('is-active'); });
      anchors.forEach(function (anchor) { anchor.removeAttribute('aria-current'); });
      if (read) { read.current.setAttribute('aria-current', 'true'); }
    }

    // The heading that is waiting its turn to be marked, if any.
    var shownPoint = null;

    function show(scrollXDirection, scrollYDirection, visibleRatio) {
      var id = this.id;

      // Going down, a heading on its way out at the top does not take the turn of a later one that has
      // just come in.
      if (scrollYDirection === 'down' && shownPoint && shownPoint.compareDocumentPosition(this) & Node.DOCUMENT_POSITION_PRECEDING) { return; }
      shownPoint = this;

      clearTimeout(observerShow);
      observerShow = setTimeout(function () {
        shownPoint = null;

        var elements = iterateByCond((function () { return anchors; })(), function () { return this.getAttribute('href') === '#' + id; });
        if (!elements) { return; }

        elements.current.classList.add('is-active');
        elements.prev.forEach(function (element) {
          element.classList.add('is-active');
        });
        setCurrentAnchor();
        scrollSituate(menuListContainer, elements.current);
      }, 200);
    }

    function hide(scrollXDirection, scrollYDirection, intersectionEntry) {
      var id = this.id;

      clearTimeout(observerHide);
      observerHide = setTimeout(function () {
        var elements = iterateByCond((function () { return anchors; })(), function () { return this.getAttribute('href') === '#' + id; });
        if (!elements) { return; }

        if (scrollYDirection === 'up') {
          elements.current.classList.remove('is-active');
          elements.next.forEach(function (element) {
            element.classList.remove('is-active');
          });
          setCurrentAnchor();

          if (elements.prev.length) {
            scrollSituate(menuListContainer, elements.prev[elements.prev.length - 1]);
          }
        }
      }, 200);
    }

    var observerShow, observerHide, observerHandler = observer(points, show, hide);
    window['_TOC_OBSERVER_RESET'] = function(mode) {
      observerHandler.disconnect();
      points = document.querySelectorAll('main h2, main h3, main h4, main h5, main h6');
      menuList.textContent = '';
      lastItem = null;
      points.forEach(setPoint);
      anchors = document.querySelectorAll('.toc .menu-list a');
      observerHandler = observer(points, show, hide);
      if (!mode) {
        goHashLocation();
      }
    };

    function goHashLocation(){
      var hash = window.location.hash + '';
      if (hash) {
        var element = iterateByCond(anchors, function () { return this.getAttribute('href') === hash; });
        if (element) {
          element.current.click();
          var target = document.getElementById(element.current.getAttribute('href').slice(1));
          if (target) {
            var details = target.closest('details');
            if (details) {
              details.open = true;
            }
          }
        }
      }
    }

    goHashLocation();
  }
});
