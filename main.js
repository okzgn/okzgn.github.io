/*
  Welcome to OKZGN main landing page script.
  The entire website was written by Elias Alvarado Soshina.
  https://github.com/okzgn
  hello@okzgn.com

  Psalm 73:25... I used to think so, but I found out that I'm not that good.
*/

document.addEventListener('DOMContentLoaded', function () {
    var STORAGE_KEY = 'okzgn_cart_session';

    // What this script writes, in the language of the page (<html lang>). The Spanish page is /es/.
    var TEXTS = {
        en: {
            billing: { ondemand: 'On Demand', retainer: 'Retainer', subscription: 'Subscription' },
            perHour: '/hr',
            perMonth: '/mo',
            hoursPerMonth: ' hrs/mo',
            service: ' service',
            services: ' services',
            fallbackName: 'Service',
            cart: 'Cart',
            added: '{name} added',
            removed: '{name} removed',
            remove: 'Remove {name}',
            clientName: 'Enter the client name (at least 2 characters).',
            order: {
                title: 'OKZGN - Service Order',
                date: 'Date',
                order: 'Order',
                noOrder: 'N/A',
                client: 'Client',
                noClient: 'Not provided',
                status: 'Status: Pending confirmation',
                requested: 'Services requested:',
                total: 'Total',
                request: 'I would like to receive a formal proposal covering scope, estimated timeline, and commercial terms for the services above, and to know the next steps.'
            },
            form: {
                tooMany: 'Too many inquiries in a short time. Wait a few minutes and retry, or use WhatsApp or email.',
                serverProblem: 'The server has a problem right now. Retry in a few minutes, or use WhatsApp or email.',
                notAccepted: 'The inquiry was not accepted',
                review: '. Review the details and retry, or use WhatsApp or email.',
                noConnection: 'Connection failed. Check your connection and retry, or use WhatsApp or email.',
                tooLong: 'The server is taking too long, so the inquiry may not have arrived. Retry, or use WhatsApp or email.',
                received: 'Inquiry received.',
                sending: 'Sending...',
                sent: 'Inquiry sent. A response typically arrives within 1–2 business days.'
            }
        },
        es: {
            billing: { ondemand: 'Bajo demanda', retainer: 'Contrato mensual', subscription: 'Suscripción' },
            perHour: '/h',
            perMonth: '/mes',
            hoursPerMonth: ' h/mes',
            service: ' servicio',
            services: ' servicios',
            fallbackName: 'Servicio',
            cart: 'Carrito',
            added: 'Se agregó {name}',
            removed: 'Se quitó {name}',
            remove: 'Quitar {name}',
            clientName: 'Ingrese el nombre del cliente (al menos 2 caracteres).',
            order: {
                title: 'OKZGN - Pedido de servicios',
                date: 'Fecha',
                order: 'Pedido',
                noOrder: 'N/D',
                client: 'Cliente',
                noClient: 'No indicado',
                status: 'Estado: Pendiente de confirmación',
                requested: 'Servicios solicitados:',
                total: 'Total',
                request: 'Quisiera recibir una propuesta formal con el alcance, el plazo estimado y las condiciones comerciales de los servicios indicados, y conocer los próximos pasos.'
            },
            form: {
                tooMany: 'Demasiadas consultas en poco tiempo. Espere unos minutos y vuelva a intentarlo, o use WhatsApp o el correo electrónico.',
                serverProblem: 'El servidor tiene un problema en este momento. Vuelva a intentarlo en unos minutos, o use WhatsApp o el correo electrónico.',
                notAccepted: 'No se aceptó la consulta',
                review: '. Revise los datos y vuelva a intentarlo, o use WhatsApp o el correo electrónico.',
                noConnection: 'Falló la conexión. Revise su conexión y vuelva a intentarlo, o use WhatsApp o el correo electrónico.',
                tooLong: 'El servidor está tardando demasiado, así que la consulta pudo no haber llegado. Vuelva a intentarlo, o use WhatsApp o el correo electrónico.',
                received: 'Consulta recibida.',
                sending: 'Enviando...',
                sent: 'Consulta enviada. La respuesta suele llegar en 1 o 2 días hábiles.'
            }
        }
    };
    var texts = TEXTS[document.documentElement.lang] || TEXTS.en;

    // A text with the name of a service in it ('{name} added').
    function withName(text, name) {
        return text.replace('{name}', function () { return name; });
    }

    // The parts of the cart are all together in index.html, so they are not checked one by one.
    var checkoutButton = document.getElementById('checkout');
    var cart = document.getElementById('cart');
    var cartList = document.getElementById('cart-list');
    var cartTotal = document.getElementById('cart-total');
    var cartOrder = document.getElementById('cart-order');
    var cartContact = document.getElementById('cart-contact');
    var cartStatus = document.getElementById('cart-status');
    var clientInput = document.getElementById('cart-client-name');
    var clientError = document.getElementById('cart-client-error');
    var WHATSAPP_URL = 'https://wa.me/593979522180';
    var currentOrderId = null;
    var lastOrderLines = [];

    var billingSwitch = document.querySelector('.billing-switch');
    var billingOpts = document.querySelectorAll('.billing-opt');
    var billingCopies = document.querySelectorAll('[data-billing-copy]');
    var billingMap = [];
    var billingMode = 'ondemand';
    var BILLING_LABELS = texts.billing;

    Array.prototype.forEach.call(document.querySelectorAll('.services .list li'), function (li) {
        var price = li.querySelector('.price');
        if (!price) { return; }
        var base = price.textContent;
        var retainer = price.getAttribute('data-retainer') || base.replace(texts.perHour, texts.perMonth);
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

    // The mode a service is ordered in. The ones with a price of their own, per project, month or year, are not
    // offered as a monthly retainer: they stay on demand, whatever the switch says.
    function modeFor(li, mode) {
        var prices = li._billingPrices;
        return mode === 'retainer' && prices && prices.retainer === prices.ondemand ? 'ondemand' : mode;
    }

    function refreshStaleModes() {
        Array.prototype.forEach.call(selectedItems(), function (li) {
            var stale = !!li.closest('section.ondemand') && li.getAttribute('data-billing') !== modeFor(li, billingMode);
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
        btn.closest('.services').classList.toggle('billing-retainer', mode === 'retainer');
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

    // The visitor's date, as 2026-12-24: the order number and the order message both show it.
    function localDate() {
        var d = new Date();
        return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    }

    // The date and five random characters, without the ones that look alike (0 and O; 1, I and L).
    function newOrderId() {
        var CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
        var random = Array.prototype.map.call(window.crypto.getRandomValues(new Uint8Array(5)), function (n) {
            return CHARS[n % CHARS.length];
        });
        return 'ORD-' + localDate().slice(2).replace(/-/g, '') + '-' + random.join('');
    }

    function selectedItems() {
        return Array.prototype.slice.call(document.querySelectorAll('.services .list li.selected'));
    }

    function isCartOpen() {
        return cart.classList.contains('open');
    }

    function openCart() {
        renderCart();
        cart.classList.add('open');
        cart.setAttribute('aria-hidden', 'false');
        checkoutButton.classList.add('open');
        checkoutButton.setAttribute('aria-expanded', 'true');
        cart.focus({ preventScroll: true });
    }

    function closeCart() {
        // The panel is about to be hidden: the focus goes back to the button that opened it.
        if (cart.contains(document.activeElement)) { checkoutButton.focus({ preventScroll: true }); }
        cart.classList.remove('open');
        cart.setAttribute('aria-hidden', 'true');
        checkoutButton.classList.remove('open');
        checkoutButton.setAttribute('aria-expanded', 'false');
    }

    function countText(count) {
        return count + (count === 1 ? texts.service : texts.services);
    }

    // The name a service is stored under: the English one, which the Spanish page keeps in data-service,
    // so the cart is the same in both languages.
    function serviceKey(li) {
        var name = li.querySelector('b');
        return li.getAttribute('data-service') || (name ? name.textContent.trim() : '');
    }

    // Tells screen readers what changed in the cart (hidden text in index.html).
    function announce(li, change) {
        cartStatus.textContent = withName(texts[change], li.querySelector('b').textContent) + '. ' + texts.cart + ': ' + countText(selectedItems().length) + '.';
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
        checkoutButton.setAttribute('aria-label', texts.cart + ', ' + countText(count));
        checkoutButton.classList.toggle('show', count > 0);
        cartTotal.textContent = countText(count);
        cartOrder.textContent = currentOrderId || '';
        if (count === 0 && isCartOpen()) {
            closeCart();
        }
        saveCartState();
    }

    function select(li, mode) {
        li.classList.add('selected');
        li.setAttribute('data-billing', modeFor(li, mode));
        li.querySelector('button').setAttribute('aria-pressed', 'true');
        syncBillingVisuals();
    }

    function deselect(li) {
        li.classList.remove('selected', 'mode-stale');
        li.removeAttribute('data-billing');
        li.querySelector('button').setAttribute('aria-pressed', 'false');
        syncBillingVisuals();
    }

    function renderCart() {
        cartList.textContent = '';
        var orderLines = [];
        selectedItems().forEach(function (li) {
            var name = li.querySelector('b');
            var price = li.querySelector('.price');
            var icon = li.querySelector('.icon img');
            var mode = li.getAttribute('data-billing') || '';
            var modeLabel = BILLING_LABELS[mode] || '';
            if (mode === 'retainer' && name && name.dataset.retainerHours) {
                modeLabel += ' · ' + name.dataset.retainerHours + texts.hoursPerMonth;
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
            b.textContent = name ? name.textContent : texts.fallbackName;
            info.appendChild(b);
            if (modeLabel) {
                var tag = document.createElement('span');
                tag.className = 'cart-mode';
                tag.textContent = modeLabel;
                info.appendChild(tag);
            }
            if (priceText) {
                var pr = document.createElement('span');
                pr.className = 'cart-price';
                pr.textContent = priceText;
                info.appendChild(pr);
            }
            row.appendChild(info);

            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'cart-remove';
            remove.setAttribute('aria-label', withName(texts.remove, b.textContent));
            remove.innerHTML = TRASH_SVG;
            remove.addEventListener('click', function (event) {
                var index = Array.prototype.indexOf.call(cartList.children, row);
                deselect(li);
                syncCount();
                renderCart();
                announce(li, 'removed');
                // This button is gone: the focus goes to the one of the next service or, when the cart is
                // empty and closed, to the card of the service just removed. The page follows it only
                // for the keyboard (a click without mouse has detail 0).
                var next = cartList.children[Math.min(index, cartList.children.length - 1)] || li;
                next.querySelector('button').focus({ preventScroll: event.detail > 0 });
            });
            row.appendChild(remove);

            cartList.appendChild(row);

            orderLines.push((orderLines.length + 1) + '. ' + b.textContent + (priceText ? ' - ' + priceText : '') + (modeLabel ? ' [' + modeLabel + ']' : ''));
        });

        lastOrderLines = orderLines;
        updateCheckoutLink();
    }

    function updateCheckoutLink() {
        var client = clientInput.value.trim();
        var order = texts.order;
        var message = order.title + '\n\n'
            + order.date + ': ' + localDate() + '\n'
            + order.order + ': ' + (currentOrderId || order.noOrder) + '\n'
            + order.client + ': ' + (client || order.noClient) + '\n'
            + order.status + '\n\n'
            + order.requested + '\n'
            + lastOrderLines.join('\n') + '\n\n'
            + order.total + ': ' + countText(lastOrderLines.length) + '\n\n'
            + order.request;
        cartContact.href = WHATSAPP_URL + '?text=' + encodeURIComponent(message);
    }

    // Says next to the field what is wrong with the client name; an empty text takes the error away.
    function setClientError(text) {
        clientError.textContent = text;
        if (text) { clientInput.setAttribute('aria-invalid', 'true'); }
        else { clientInput.removeAttribute('aria-invalid'); }
    }

    function checkClientName() {
        var length = clientInput.value.trim().length;
        var valid = length >= 2 && length <= 48;
        setClientError(valid ? '' : texts.clientName);
        return valid;
    }

    clientInput.addEventListener('input', function () {
        if (clientError.textContent) { checkClientName(); }
        updateCheckoutLink();
        saveCartState();
    });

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

    // A click on a service card adds it to the cart or takes it out.
    document.addEventListener('click', function (event) {
        var toggle = event.target.closest('.service-card > button');
        if (!toggle) { return; }

        var li = toggle.parentElement;
        var adding = !li.classList.contains('selected');
        if (adding) { select(li, li.closest('section.ondemand') ? billingMode : 'subscription'); }
        else { deselect(li); }
        syncCount();
        if (isCartOpen()) { renderCart(); }
        announce(li, adding ? 'added' : 'removed');
    });

    checkoutButton.addEventListener('click', function () {
        if (isCartOpen()) { closeCart(); } else { openCart(); }
    });

    cartContact.addEventListener('click', function (event) {
        if (checkClientName()) { closeCart(); return; }
        event.preventDefault();
        clientInput.focus();
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && isCartOpen()) { closeCart(); }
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
    // reason as {"error": "..."}, in English, so only the English page repeats it.
    function rejectionText(status, body) {
        var reason = '';
        if (texts === TEXTS.en) {
            try { reason = JSON.parse(body).error; } catch (e) {}
        }
        reason = typeof reason === 'string' && reason.length <= 160 ? reason.trim().replace(/[.\s]+$/, '') : '';

        if (status === 429) { return texts.form.tooMany; }
        if (status >= 500) { return texts.form.serverProblem; }
        return texts.form.notAccepted + (reason ? ': ' + reason : '') + texts.form.review;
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
            return texts.form.noConnection;
        });

        var timeout = new Promise(function (resolve) {
            timer = setTimeout(function () {
                resolve(texts.form.tooLong);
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

    if (contactForm && contactSubmit && window.fetch) {
        // In the HTML the button is disabled, next to a text that points to WhatsApp and email: that is
        // what a visitor sees when this script does not run.
        contactSubmit.disabled = false;
        setFormStatus('', '');

        contactForm.addEventListener('submit', function (event) {
            event.preventDefault();
            if (!contactForm.checkValidity()) { contactForm.reportValidity(); return; }
            var data = new FormData(contactForm);
            if ((data.get('website') || '').length) {
                setFormStatus('ok', texts.form.received);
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
            setFormStatus('info', texts.form.sending);
            sendInquiry(payload).then(function (failure) {
                contactSubmit.disabled = false;
                // The form keeps what was written, to retry.
                if (failure) { setFormStatus('err', failure); return; }

                contactForm.reset();
                modelTouched = false;

                try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) {}
                // The client name is in the cart, outside the form; syncCount() would store it again.
                clientInput.value = '';
                setClientError('');
                Array.prototype.forEach.call(selectedItems(), deselect);
                syncCount();

                setFormStatus('ok', texts.form.sent);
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
            return {
                title: serviceKey(li),
                billing: li.getAttribute('data-billing') || billingMode
            };
        });

        var clientName = clientInput.value.trim();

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

    // Whether a stored cart is what saveCartState() writes.
    function isCartState(state) {
        return !!state
            && (state.orderId === null || /^ORD-\d{6}-[0-9A-Z]{5}$/.test(state.orderId))
            && (state.billingMode === 'ondemand' || state.billingMode === 'retainer')
            && typeof state.clientName === 'string'
            && Array.isArray(state.items)
            && state.items.every(function (item) {
                return !!item && typeof item.title === 'string' && BILLING_LABELS.hasOwnProperty(item.billing);
            });
    }

    // Brings back the cart of this tab after a reload. A stored cart with any other content (an older
    // format, a damaged entry) is thrown away whole, so the cart never comes back half done.
    function restoreCartState() {
        var state, billing = Object.create(null);
        try { state = JSON.parse(sessionStorage.getItem(STORAGE_KEY)); } catch (e) {}
        if (!isCartState(state)) {
            try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) {}
            return;
        }

        clientInput.value = state.clientName;
        currentOrderId = state.orderId;
        if (state.billingMode !== billingMode) {
            applyBilling(document.querySelector('.billing-opt[data-billing="' + state.billingMode + '"]'), state.billingMode);
        }

        state.items.forEach(function (item) { billing[item.title] = item.billing; });
        Array.prototype.forEach.call(document.querySelectorAll('.services .list li'), function (li) {
            var mode = billing[serviceKey(li)];
            if (mode) { select(li, mode); }
        });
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
        var spanish = document.documentElement.lang === 'es';
        var label = function () {
            toggle.classList.toggle('is-paused', paused);
            toggle.setAttribute('aria-label', paused ? (spanish ? 'Reproducir animación' : 'Play animation') : (spanish ? 'Pausar animación' : 'Pause animation'));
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
