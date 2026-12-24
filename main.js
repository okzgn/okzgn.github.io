/*
  Welcome to OKZGN main landing page script.
  The entire website was written by Elias Alvarado Soshina.
  https://github.com/okzgn
  hello@okzgn.com

  Psalm 73:25... I used to think so, but I found out that I'm not that good.
*/

document.addEventListener('DOMContentLoaded', function () {
    var STORAGE_KEY = 'okzgn_cart_session';

    var checkoutButton = document.getElementById('checkout');
    var cart = document.getElementById('cart');
    var cartList = document.getElementById('cart-list');
    var cartTotal = document.getElementById('cart-total');
    var cartOrder = document.getElementById('cart-order');
    var cartContact = document.getElementById('cart-contact');
    var cartStatus = document.getElementById('cart-status');
    var clientInput = document.getElementById('cart-client-name');
    var WHATSAPP_URL = 'https://wa.me/593979522180';
    var currentOrderId = null;
    var lastOrderLines = [];
    var services = document.querySelectorAll('.services');

    var billingSwitch = document.querySelector('.billing-switch');
    var billingOpts = document.querySelectorAll('.billing-opt');
    var billingCopies = document.querySelectorAll('[data-billing-copy]');
    var billingMap = [];
    var billingMode = 'ondemand';
    var BILLING_LABELS = { ondemand: 'On Demand', retainer: 'Retainer', subscription: 'Subscription' };

    Array.prototype.forEach.call(services ? document.querySelectorAll('.services .list li') : [], function (li) {
        var price = li.querySelector('.price');
        if (!price) { return; }
        var base = price.textContent;
        var retainer = price.getAttribute('data-retainer') || base.replace('/hr', '/mo');
        li._billingPrices = {
            ondemand: base,
            retainer: retainer,
            subscription: base
        };
        if (retainer !== base) {
            var hours = price.getAttribute('data-retainer-hours');
            var name = li.querySelector('b');
            if (hours && name) { name.dataset.retainerHours = hours; }
            billingMap.push({
                price: price,
                textNode: price.firstChild,
                sub: price.querySelector('sub'),
                ondemand: base,
                retainer: retainer
            });
        }
    });

    function refreshStaleModes() {
        Array.prototype.forEach.call(selectedItems(), function (li) {
            var stale = !!li.closest('section.ondemand') && li.getAttribute('data-billing') !== billingMode;
            li.classList.toggle('mode-stale', stale);
        });
    }

    function applyUnits() {
        billingMap.forEach(function (item) {
            var li = item.price.closest('li');
            var stale = li && li.classList.contains('mode-stale') ? li.getAttribute('data-billing') : '';
            var mode = item[stale] ? stale : billingMode;
            var text = item[mode];
            var sep = text.lastIndexOf('/');
            item.textNode.nodeValue = text.slice(0, sep);
            item.sub.textContent = text.slice(sep);
        });
    }

    function syncBillingVisuals() {
        refreshStaleModes();
        applyUnits();
    }

    function applyBilling(btn, mode) {
        billingMode = mode;
        var _services = btn.closest('.services');
        if (services) { _services.classList.toggle('billing-retainer', mode === 'retainer'); }
        Array.prototype.forEach.call(billingCopies, function (p) {
            p.hidden = p.getAttribute('data-billing-copy') !== mode;
        });
        Array.prototype.forEach.call(billingOpts, function (btn) {
            var active = btn.getAttribute('data-billing') === mode;
            btn.classList.toggle('selected', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (modelSelect && !modelTouched && BILLING_LABELS[mode]) { modelSelect.value = mode; }
        syncBillingVisuals();
        if (selectedItems().length > 0) { renderCart(); }
        saveCartState();
    }

    if (billingSwitch) {
        billingSwitch.addEventListener('click', function (event) {
            var btn = event.target.closest('.billing-opt');
            if (!btn) { return; }
            applyBilling(btn, btn.getAttribute('data-billing'));
        });
    }

    var TRASH_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<polyline points="3 6 5 6 21 6"></polyline>'
        + '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>'
        + '<path d="M10 11v6M14 11v6"></path>'
        + '<path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>'
        + '</svg>';

    function pad2(v) { return (v < 10 ? '0' : '') + v; }

    function newOrderId() {
        var d = new Date();
        return 'ORD-' + String(d.getFullYear()).slice(2) + pad2(d.getMonth() + 1) + pad2(d.getDate())
            + '-' + Date.now().toString(36).toUpperCase().slice(-5);
    }

    function selectedItems() {
        return Array.prototype.slice.call(
            services ? document.querySelectorAll('.services .list li.selected') : []
        );
    }

    // The back to top button (main_commons.js) appears past the same offset; lift the cart above it.
    function updateUp() {
        var up = window.scrollY > 480;
        checkoutButton.classList.toggle('up', up);
        cart.classList.toggle('up', up);
    }

    window.addEventListener('scroll', updateUp, { passive: true });
    updateUp();

    function isCartOpen() {
        return cart.classList.contains('open');
    }

    function openCart() {
        renderCart();
        cart.classList.add('open');
        cart.setAttribute('aria-hidden', 'false');
        checkoutButton.classList.add('open');
        checkoutButton.setAttribute('aria-expanded', 'true');
    }

    function closeCart() {
        cart.classList.remove('open');
        cart.setAttribute('aria-hidden', 'true');
        checkoutButton.classList.remove('open');
        checkoutButton.setAttribute('aria-expanded', 'false');
    }

    function countText(count) {
        return count + (count === 1 ? ' service' : ' services');
    }

    // Tells screen readers what changed in the cart (hidden text in index.html).
    function announce(li, change) {
        var name = li.querySelector('b');
        if (cartStatus) {
            cartStatus.textContent = (name ? name.textContent : 'Service') + ' ' + change + '. Cart: ' + countText(selectedItems().length) + '.';
        }
    }

    function syncCount() {
        var count = selectedItems().length;
        if (count > 0 && !currentOrderId) {
            currentOrderId = newOrderId();
        }
        if (count === 0) {
            currentOrderId = null;
        }
        checkoutButton.setAttribute('data-count', count);
        checkoutButton.setAttribute('aria-label', 'Cart, ' + countText(count));
        checkoutButton.classList.toggle('show', count > 0);
        if (cartTotal) {
            cartTotal.textContent = countText(count);
        }
        if (cartOrder) {
            cartOrder.textContent = currentOrderId || '';
        }
        if (count === 0 && isCartOpen()) {
            closeCart();
        }
        saveCartState();
    }

    function deselect(li) {
        li.classList.remove('selected', 'mode-stale');
        li.removeAttribute('data-billing');
        var link = li.querySelector('a');
        if (link) { link.setAttribute('aria-pressed', 'false'); }
        syncBillingVisuals();
    }

    function renderCart() {
        if (!cartList) { return; }
        cartList.textContent = '';
        var orderLines = [];
        selectedItems().forEach(function (li) {
            var name = li.querySelector('b');
            var price = li.querySelector('.price');
            var icon = li.querySelector('.icon img');
            var mode = li.getAttribute('data-billing') || '';
            var modeLabel = BILLING_LABELS[mode] || '';
            if (mode === 'retainer' && name && name.dataset.retainerHours) {
                modeLabel += ' · ' + name.dataset.retainerHours + ' hrs/mo';
            }
            var priceText = (li._billingPrices && li._billingPrices[mode]) || (price ? price.textContent : '');

            var row = document.createElement('li');

            var ico = document.createElement('span');
            ico.className = 'cart-ico icon-warm';
            if (icon) {
                var img = document.createElement('img');
                // #warm switches the icon to its orange stroke, to match the warm panel.
                img.src = icon.getAttribute('src') + '#warm';
                img.alt = '';
                img.loading = 'lazy';
                img.decoding = 'async';
                ico.appendChild(img);
            }
            row.appendChild(ico);

            var info = document.createElement('div');
            info.className = 'cart-info';
            var b = document.createElement('b');
            b.textContent = name ? name.textContent : 'Service';
            info.appendChild(b);
            if (modeLabel) {
                var tag = document.createElement('span');
                tag.className = 'cart-mode';
                tag.textContent = modeLabel;
                info.appendChild(tag);
            }
            row.appendChild(info);

            if (priceText) {
                var pr = document.createElement('span');
                pr.className = 'cart-price';
                pr.textContent = priceText;
                row.appendChild(pr);
            }

            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'cart-remove';
            remove.setAttribute('aria-label', 'Remove ' + b.textContent);
            remove.innerHTML = TRASH_SVG;
            remove.addEventListener('click', function () {
                deselect(li);
                syncCount();
                renderCart();
                announce(li, 'removed');
            });
            row.appendChild(remove);

            cartList.appendChild(row);

            orderLines.push((orderLines.length + 1) + '. ' + b.textContent + (priceText ? ' - ' + priceText : '') + (modeLabel ? ' [' + modeLabel + ']' : ''));
        });

        lastOrderLines = orderLines;
        updateCheckoutLink();
    }

    function updateCheckoutLink() {
        if (!cartContact) { return; }
        var client = clientInput ? clientInput.value.trim() : '';
        var message = 'OKZGN - Service Order\n\n'
            + 'Date: ' + new Date().toISOString().slice(0, 10) + '\n'
            + 'Order: ' + (currentOrderId || 'N/A') + '\n'
            + 'Client: ' + (client || 'Not provided') + '\n'
            + 'Status: Pending confirmation\n\n'
            + 'Services requested:\n'
            + lastOrderLines.join('\n') + '\n\n'
            + 'Total: ' + lastOrderLines.length + (lastOrderLines.length === 1 ? ' service' : ' services') + '\n\n'
            + 'I would like to receive a formal proposal covering scope, estimated timeline, and commercial terms for the services above, and to know the next steps.';
        cartContact.href = WHATSAPP_URL + '?text=' + encodeURIComponent(message);
    }

    if (clientInput) {
        clientInput.addEventListener('input', function () {
            updateCheckoutLink();
            saveCartState();
        });
    }

    var revealParagraphs = document.querySelectorAll('.services .category > p');
    var HINT_GAP = 650;
    var HINT_HOLD = 1400;
    var hintQueueTail = 0;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function stopHint(p) {
        if (p._hintTimers) {
            p._hintTimers.forEach(function (t) { clearTimeout(t); });
            p._hintTimers = null;
        }
        var span = p.querySelector('span');
        if (span) { span.classList.remove('cart-hint-on', 'cart-hint-off'); }
    }

    function startHint(p, span, inDelay, outDelay) {
        stopHint(p);
        p._hintTimers = [
            setTimeout(function () {
                if (p.classList.contains('show')) { span.classList.add('cart-hint-on'); }
            }, inDelay),
            setTimeout(function () {
                span.classList.remove('cart-hint-on');
                span.classList.add('cart-hint-off');
                p._hintTimers = null;
            }, outDelay)
        ];
    }

    function cascadeHints(list) {
        if (!list.length) { return; }
        var now = Date.now();
        var base = Math.min(Math.max(now, hintQueueTail), now + 1300);
        var n = list.length;
        var lastEntry = base + (n - 1) * HINT_GAP;
        list.forEach(function (p, i) {
            var span = p.querySelector('span');
            var inAt = reduceMotion ? now : base + i * HINT_GAP;
            var outAt = reduceMotion ? now + HINT_GAP + HINT_HOLD : lastEntry + HINT_HOLD + (n - 1 - i) * HINT_GAP;
            hintQueueTail = Math.max(hintQueueTail, outAt);
            startHint(p, span, inAt - now, outAt - now);
        });
    }

    if ('IntersectionObserver' in window) {
        var revealObserver = new IntersectionObserver(function (entries) {
            var entering = [];
            entries.forEach(function (entry) {
                var p = entry.target;
                p.classList.toggle('show', entry.isIntersecting);
                if (!p.querySelector('span')) { return; }
                if (entry.isIntersecting) { entering.push(p); }
                else { stopHint(p); }
            });
            cascadeHints(entering);
        }, { rootMargin: '0px 0px -8% 0px' });
        Array.prototype.forEach.call(revealParagraphs, function (p) {
            revealObserver.observe(p);
        });
    }
    else {
        Array.prototype.forEach.call(revealParagraphs, function (p) {
            p.classList.add('show');
            if (p.querySelector('span')) { startHint(p, p.querySelector('span'), 0, HINT_GAP + HINT_HOLD); }
        });
    }

    if (services) {
      services.forEach(function(_services) {
        _services.addEventListener('click', function (event) {
            if (event.target.closest('.spec-link')) { return; }
            var link = event.target.closest('.services .list li > a:not(.spec-link)');
            if (!link) { return; }

            event.preventDefault();
            var li = link.parentElement;
            var selected = li.classList.toggle('selected');
            if (selected) {
                li.classList.remove('mode-stale');
                li.dataset.billing = li.closest('section.ondemand') ? billingMode : 'subscription';
            } else {
                li.classList.remove('mode-stale');
                li.removeAttribute('data-billing');
            }
            syncBillingVisuals();
            link.setAttribute('aria-pressed', selected ? 'true' : 'false');
            syncCount();
            if (isCartOpen()) { renderCart(); }
            announce(li, selected ? 'added' : 'removed');
        });
      });
    }

    checkoutButton.addEventListener('click', function () {
        if (isCartOpen()) { closeCart(); } else { openCart(); }
    });

    if (cart) {
        cart.addEventListener('click', function (event) {
            var cta = event.target.closest('a');
            if (!cta) { return; }
            var name = clientInput ? clientInput.value.trim() : '';
            if (cta === cartContact && (name.length < 2 || name.length > 48)) {
                event.preventDefault();
                if (clientInput) { clientInput.focus(); }
                return;
            }
            closeCart();
        });
    }

    document.addEventListener('keydown', function (event) {
        if (event.target.closest && event.target.closest('.spec-link')) { return; }
        var link = event.target.closest('.services .list li > a:not(.spec-link)');
        if (link && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          link.click();
        }
        else if (event.key === 'Escape' && isCartOpen()) { closeCart(); }
    });

    var contactForm = document.getElementById('contact-form');
    var contactSubmit = document.getElementById('cf-submit');
    var contactStatus = document.getElementById('cf-status');
    var modelSelect = document.getElementById('cf-model');
    var modelTouched = false;
    var CONTACT_ENDPOINT = 'https://inquiry.okzgn.com/';
    var CONTACT_TIMEOUT = 15000;

    function setFormStatus(kind, text) {
        if (!contactStatus) { return; }
        contactStatus.textContent = text;
        contactStatus.className = 'form-status' + (kind ? ' form-' + kind : '');
    }

    // What to tell the visitor when the server answers but does not take the inquiry. It explains its
    // reason as {"error": "..."}.
    function rejectionText(status, body) {
        var reason = '';
        try { reason = JSON.parse(body).error; } catch (e) {}
        reason = typeof reason === 'string' && reason.length <= 160 ? reason.trim().replace(/[.\s]+$/, '') : '';

        if (status === 429) { return 'Too many inquiries in a short time. Wait a few minutes and retry, or use WhatsApp or email.'; }
        if (status >= 500) { return 'The server has a problem right now. Retry in a few minutes, or use WhatsApp or email.'; }
        return 'The inquiry was not accepted' + (reason ? ': ' + reason : '') + '. Review the details and retry, or use WhatsApp or email.';
    }

    // Sends the inquiry. Resolves with an empty text when the server takes it, or with the message to show
    // when it does not, when there is no connection, or when there is no answer in time.
    function sendInquiry(payload) {
        var controller = window.AbortController ? new AbortController() : null;
        var timer;

        var request = fetch(CONTACT_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller ? controller.signal : undefined
        }).then(function (res) {
            if (res.ok) { return ''; }
            return res.text().then(function (body) { return rejectionText(res.status, body); });
        }).catch(function () {
            return 'Connection failed. Check your connection and retry, or use WhatsApp or email.';
        });

        var timeout = new Promise(function (resolve) {
            timer = setTimeout(function () {
                resolve('The server is taking too long, so the inquiry may not have arrived. Retry, or use WhatsApp or email.');
                if (controller) { controller.abort(); }
            }, CONTACT_TIMEOUT);
        });

        return Promise.race([request, timeout]).then(function (failure) {
            clearTimeout(timer);
            return failure;
        });
    }

    if (modelSelect) {
        modelSelect.addEventListener('change', function () { modelTouched = true; });
    }

    if (contactForm && contactSubmit) {
        contactForm.addEventListener('submit', function (event) {
            if (!window.fetch) { return; }
            event.preventDefault();
            if (!contactForm.checkValidity()) { contactForm.reportValidity(); return; }
            var data = new FormData(contactForm);
            if ((data.get('website') || '').length) {
                setFormStatus('ok', 'Inquiry received.');
                return;
            }
            if (selectedItems().length > 0) { renderCart(); }
            var payload = {
                source: 'https://okzgn.com',
                page: location.pathname,
                referrer: document.referrer || '',
                locale: navigator.language || '',
                timestamp: new Date().toISOString(),
                name: data.get('name').trim(),
                email: data.get('email').trim(),
                company: (data.get('company') || '').trim(),
                phone: (data.get('phone') || '').trim(),
                service: data.get('service'),
                model: data.get('model'),
                message: data.get('message').trim(),
                order: { id: currentOrderId || newOrderId(), items: (selectedItems().length > 0 ? lastOrderLines.slice() : ['Without items']) }
            };
            contactSubmit.disabled = true;
            setFormStatus('info', 'Sending...');
            sendInquiry(payload).then(function (failure) {
                contactSubmit.disabled = false;
                // The form keeps what was written, to retry.
                if (failure) { setFormStatus('err', failure); return; }

                contactForm.reset();
                modelTouched = false;

                try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) {}
                // The client name is in the cart, outside the form; syncCount() would store it again.
                if (clientInput) { clientInput.value = ''; }
                Array.prototype.forEach.call(selectedItems(), deselect);
                syncCount();

                setFormStatus('ok', 'Inquiry sent. A response typically arrives within 1–2 business days.');
            });
        });
    }

    restoreCartState();
    syncBillingVisuals();
    syncCount();
    if (selectedItems().length > 0) {
        renderCart();
    }

    function saveCartState() {
      try {
        var items = selectedItems().map(function (li) {
            var nameEl = li.querySelector('b');
            return {
                title: nameEl ? nameEl.textContent.trim() : '',
                billing: li.getAttribute('data-billing') || billingMode
            };
        });

        var clientName = clientInput ? clientInput.value.trim() : '';

        if (items.length === 0 && !clientName) {
            sessionStorage.removeItem(STORAGE_KEY);
            return;
        }

        var payload = {
            orderId: currentOrderId,
            billingMode: billingMode,
            clientName: clientName,
            items: items
        };
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (e) {
      }
    }

    function restoreCartState() {
      try {
        var raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) { return; }
        var state = JSON.parse(raw);
        if (!state) { return; }

        if (state.clientName && clientInput) {
            clientInput.value = state.clientName;
        }

        if (state.orderId) {
            currentOrderId = state.orderId;
        }

        if (state.billingMode && state.billingMode !== billingMode) {
            var btn = document.querySelector('.billing-opt[data-billing="' + state.billingMode + '"]');
            if (btn) {
                applyBilling(btn, state.billingMode);
            }
        }

        if (Array.isArray(state.items) && state.items.length > 0) {
            var allLis = document.querySelectorAll('.services .list li');
            var map = {};
            state.items.forEach(function (it) {
                if (it.title) { map[it.title] = it.billing; }
            });

            Array.prototype.forEach.call(allLis, function (li) {
                var nameEl = li.querySelector('b');
                var title = nameEl ? nameEl.textContent.trim() : '';
                if (map[title]) {
                    li.classList.add('selected');
                    li.setAttribute('data-billing', map[title]);
                    var link = li.querySelector('a');
                    if (link) { link.setAttribute('aria-pressed', 'true'); }
                }
            });
        }
      } catch (e) {
      }
    }
});

/* Hero visual: replays an agent run and synchronizes the upper architecture diagram with each live
   step. As a step runs, a request beam fires from the core to its subsystem node (agents, models,
   apps or infra); when it completes, the response returns to the core and dispatches a telemetry
   pulse down the central spine into the execution window. It also works with reduced motion: beams
   are omitted and active nodes simply highlight cleanly. The run mark is the button that pauses it. */
(function () {
    var visual = document.querySelector('.hero-visual');
    var run = visual ? visual.querySelector('.hero-run') : null;
    if (!run) { return; }

    var steps = run.querySelectorAll('li');
    var clock = run.querySelector('.hero-run-clock');
    var mark = run.querySelector('.hero-run-mark');
    var core = visual.querySelector('.hero-core');
    var spine = visual.querySelector('.hero-spine');
    var channels = {};
    var nodes = {};
    Array.prototype.forEach.call(visual.querySelectorAll('.hero-channel[data-node]'), function (el) {
        channels[el.getAttribute('data-node')] = el;
    });
    Array.prototype.forEach.call(visual.querySelectorAll('.hero-node[data-node]'), function (el) {
        nodes[el.getAttribute('data-node')] = el;
    });

    var timers = [];
    var clockTimer = null;
    var startedAt = 0;

    function later(fn, ms) {
        timers.push(setTimeout(fn, ms));
    }

    function stop() {
        timers.forEach(clearTimeout);
        timers = [];
        clearInterval(clockTimer);
    }

    function resetGraph() {
        Object.keys(channels).forEach(function (k) {
            channels[k].classList.remove('is-active', 'is-returning');
        });
        Object.keys(nodes).forEach(function (k) {
            nodes[k].classList.remove('is-active');
        });
        if (core) { core.classList.remove('is-ack'); }
        if (spine) { spine.classList.remove('is-pulsing'); }
        run.classList.remove('is-dock-pulse');
    }

    function pulse(el, cls, ms) {
        if (!el) { return; }
        el.classList.remove(cls);
        el.getBoundingClientRect();
        el.classList.add(cls);
        later(function () { el.classList.remove(cls); }, ms);
    }

    function activateNode(name) {
        var ch = channels[name];
        var nd = nodes[name];
        if (ch) {
            ch.classList.remove('is-active', 'is-returning');
            ch.getBoundingClientRect();
            ch.classList.add('is-active');
        }
        if (nd) {
            nd.classList.remove('is-active');
            nd.getBoundingClientRect();
            nd.classList.add('is-active');
        }
    }

    function completeNode(name) {
        var ch = channels[name];
        var nd = nodes[name];
        if (nd) { nd.classList.remove('is-active'); }
        if (ch) {
            ch.classList.remove('is-active', 'is-returning');
            ch.getBoundingClientRect();
            ch.classList.add('is-returning');
            later(function () { ch.classList.remove('is-returning'); }, 520);
        }
        later(function () {
            pulse(core, 'is-ack', 450);
            pulse(spine, 'is-pulsing', 520);
            pulse(run, 'is-dock-pulse', 560);
        }, 220);
    }

    function tick() {
        if (clock) { clock.textContent = ((Date.now() - startedAt) / 1000).toFixed(1) + 's'; }
    }

    function resetSteps() {
        run.classList.remove('is-complete');
        Array.prototype.forEach.call(steps, function (step) {
            step.classList.remove('is-running', 'is-done');
        });
    }

    // Share of the steps that have ended, read by the progress line under the window's header.
    function progress(done) {
        run.style.setProperty('--run-progress', (done / steps.length).toFixed(3));
    }

    function start() {
        stop();
        resetGraph();
        resetSteps();
        run.classList.add('is-live');

        startedAt = Date.now();
        tick();
        clockTimer = setInterval(tick, 100);

        // The first step is already done; each next one runs for 1.1 to 1.8 s, so the checks and
        // subsystem channels light up one by one at an uneven pace.
        var at = 0;
        Array.prototype.forEach.call(steps, function (step, i) {
            var nodeName = step.getAttribute('data-node');
            if (i === 0) {
                step.classList.add('is-done');
                progress(1);
                if (nodeName) { completeNode(nodeName); }
                at = 550;
                return;
            }
            later(function () {
                step.classList.add('is-running');
                if (nodeName) { activateNode(nodeName); }
            }, at);
            at += 1100 + Math.round(Math.random() * 700);
            later(function () {
                step.classList.remove('is-running');
                step.classList.add('is-done');
                progress(i + 1);
                if (nodeName) { completeNode(nodeName); }
            }, at);
        });

        later(function () {
            clearInterval(clockTimer);
            tick();
            run.classList.add('is-complete');
        }, at + 150);

        later(start, at + 4000);
    }

    // The finished run, as the page shows it without JavaScript.
    function rest() {
        stop();
        resetGraph();
        resetSteps();
        run.classList.remove('is-live');
        run.style.removeProperty('--run-progress');
        if (clock) { clock.textContent = restTime; }
    }

    // It plays while the card is on screen, the tab is visible and the visitor has not paused it (with
    // reduced motion it starts paused). Each time it plays again, it starts over.
    var restTime = clock ? clock.textContent : '';
    var paused = !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var onScreen = true;
    var playing = false;

    function update() {
        var play = !paused && onScreen && !document.hidden;
        if (play === playing) { return; }
        playing = play;
        visual.classList.toggle('is-still', !play);
        if (play) { start(); } else { rest(); }
    }

    if (mark) {
        var toggle = document.createElement('button');
        var label = function () {
            toggle.classList.toggle('is-paused', paused);
            toggle.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
        };
        toggle.type = 'button';
        toggle.className = 'hero-run-mark';
        toggle.addEventListener('click', function () {
            paused = !paused;
            label();
            update();
        });
        label();
        mark.parentNode.replaceChild(toggle, mark);
    }

    document.addEventListener('visibilitychange', update);

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            onScreen = entries[entries.length - 1].isIntersecting;
            update();
        }).observe(visual);
    }

    visual.classList.toggle('is-still', paused);
    update();
})();
