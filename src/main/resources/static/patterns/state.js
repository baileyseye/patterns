/* ==========================================================================
   Паттерн: state
   Загружается по требованию из app.js (роутинг #/state)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 2. STATE ===== */
    var STATE_NODES = [
        { id: 'UNDER_REVIEW',          x: 20,  y: 150, w: 200, h: 58, label: 'UNDER_REVIEW' },
        { id: 'AWAITING_CONFIRMATION', x: 265, y: 30,  w: 230, h: 58, label: 'AWAITING_CONFIRMATION' },
        { id: 'REVISION_REQUIRED',     x: 20,  y: 270, w: 230, h: 58, label: 'REVISION_REQUIRED' },
        { id: 'CONFIRMED',             x: 540, y: 150, w: 200, h: 58, label: 'CONFIRMED' },
        { id: 'REJECTED',              x: 540, y: 270, w: 200, h: 58, label: 'REJECTED' }
    ];
    var TRANSITIONS = {
        UNDER_REVIEW: {
            review:              { to: 'UNDER_REVIEW',          msg: 'Документ уже на рассмотрении.', deny: true },
            sendForConfirmation: { to: 'AWAITING_CONFIRMATION', msg: 'Документ отправлен на подтверждение.' },
            requestChanges:      { to: 'REVISION_REQUIRED',     msg: 'Документ отправлен на доработку.' },
            resubmit:            { to: 'UNDER_REVIEW',          msg: 'Документ уже на рассмотрении.', deny: true },
            confirm:             { to: 'UNDER_REVIEW',          msg: 'Сначала отправьте документ на подтверждение.', deny: true },
            reject:              { to: 'REJECTED',              msg: 'Документ отклонен.' }
        },
        AWAITING_CONFIRMATION: {
            review:              { to: 'UNDER_REVIEW',          msg: 'Документ возвращен на рассмотрение.' },
            sendForConfirmation: { to: 'AWAITING_CONFIRMATION', msg: 'Документ уже ждёт подтверждения.', deny: true },
            requestChanges:      { to: 'REVISION_REQUIRED',     msg: 'Документ отправлен на доработку.' },
            resubmit:            { to: 'AWAITING_CONFIRMATION', msg: 'Документ уже ждёт подтверждения.', deny: true },
            confirm:             { to: 'CONFIRMED',             msg: 'Документ подтвержден.' },
            reject:              { to: 'REJECTED',              msg: 'Документ отклонен.' }
        },
        REVISION_REQUIRED: {
            review:              { to: 'REVISION_REQUIRED',     msg: 'Документ на доработке; используйте resubmit().', deny: true },
            sendForConfirmation: { to: 'REVISION_REQUIRED',     msg: 'Сначала доработайте документ и отправьте его заново.', deny: true },
            requestChanges:      { to: 'REVISION_REQUIRED',     msg: 'Документ уже на доработке.', deny: true },
            resubmit:            { to: 'UNDER_REVIEW',          msg: 'Документ отправлен на повторное рассмотрение.' },
            confirm:             { to: 'REVISION_REQUIRED',     msg: 'Документ на доработке нельзя подтвердить.', deny: true },
            reject:              { to: 'REJECTED',              msg: 'Документ отклонен.' }
        },
        CONFIRMED: {
            review:              { to: 'CONFIRMED', msg: 'Документ уже подтвержден, изменение состояния невозможно.', deny: true },
            sendForConfirmation: { to: 'CONFIRMED', msg: 'Документ уже подтвержден.', deny: true },
            requestChanges:      { to: 'CONFIRMED', msg: 'Документ уже подтвержден, вернуть на доработку невозможно.', deny: true },
            resubmit:            { to: 'CONFIRMED', msg: 'Документ уже подтвержден.', deny: true },
            confirm:             { to: 'CONFIRMED', msg: 'Документ уже подтвержден, повторное подтверждение невозможно.', deny: true },
            reject:              { to: 'CONFIRMED', msg: 'Документ уже подтвержден, отклонение невозможно.', deny: true }
        },
        REJECTED: {
            review:              { to: 'REJECTED', msg: 'Документ отклонен, повторное рассмотрение невозможно.', deny: true },
            sendForConfirmation: { to: 'REJECTED', msg: 'Документ отклонен.', deny: true },
            requestChanges:      { to: 'REJECTED', msg: 'Документ отклонен, вернуть на доработку невозможно.', deny: true },
            resubmit:            { to: 'REJECTED', msg: 'Документ отклонен, повторная отправка невозможна.', deny: true },
            confirm:             { to: 'REJECTED', msg: 'Документ отклонен, его нельзя подтвердить.', deny: true },
            reject:              { to: 'REJECTED', msg: 'Документ уже отклонен.', deny: true }
        }
    };

    App.registerPattern('state', {
        title: 'State', subtitle: 'Пять состояний документа: состояние меняется внутри объекта, а не выбирается снаружи', category: 'gof',
        javaClasses: ['DocumentState', 'Document', 'DocumentService'],
        essence: '<p>Паттерн <strong>State</strong>: каждая константа enum <code>DocumentState</code> сама переопределяет ' +
            'переходы и возвращает следующее состояние. <code>Document</code> лишь делегирует вызов: ' +
            '<code>state = state.sendForConfirmation(this)</code>.</p>' +
            '<p><strong>Чем отличается от Strategy:</strong> стратегию выбирают снаружи и обычно не меняют, а состояние — часть ' +
            'объекта. После вызова <code>Document.state</code> заменяется, поэтому следующий вызов обрабатывает уже новое состояние. ' +
            'В жизненном цикле три нетерминальных состояния: <code>UNDER_REVIEW</code>, <code>AWAITING_CONFIRMATION</code> и ' +
            '<code>REVISION_REQUIRED</code>.</p>',
        diagram: function (host) {
            var u = new Uml(800, 210);
            u.box(20, 30, 230, 'Document', '@Component', ['- DocumentState state = UNDER_REVIEW', '+ review() : void', '+ sendForConfirmation() : void', '+ requestChanges() : void', '+ resubmit() : void', '+ confirm() : void', '+ reject() : void'], 'spring');
            u.box(330, 20, 250, 'DocumentState', '«enum» · abstract', ['UNDER_REVIEW', 'AWAITING_CONFIRMATION', 'REVISION_REQUIRED', 'CONFIRMED', 'REJECTED', '+ review / sendForConfirmation', '+ requestChanges / resubmit', '+ confirm / reject'], 'abs');
            u.box(640, 40, 145, 'DocumentService', '@Service', ['+ processDocument()'], 'spring');
            u.arrow(250, 92, 330, 92, 'assoc', 'state');
            u.arrow(640, 80, 580, 80, 'dep', 'вызывает');
            put(host, u, 'Enum с abstract-методами компилируется в набор анонимных подклассов. После вызова <code>Document.state</code> заменяется — следующий вызов идёт уже в новое состояние.');
        },
        demo: function (host, ctx) {
            var W = 760, H = 360;
            host.innerHTML =
                '<div class="demo-controls">' +
                '<button class="btn" type="button" data-scenario>▶ Сценарий DocumentService</button>' +
                '<button class="btn ghost" type="button" data-reset>сброс</button>' +
                '<button class="btn ghost" type="button" data-clear>очистить лог</button>' +
                '</div>' +
                '<div class="state-hero" id="stHero">' +
                '<div class="state-hero-main">' +
                '<span class="state-kicker">Document.state</span>' +
                '<strong class="state-name" id="stName">UNDER_REVIEW</strong>' +
                '<p class="state-desc" id="stDesc">Документ поступил на рассмотрение: можно подтвердить или отклонить.</p>' +
                '<code class="state-call" id="stCall">Document.state = UNDER_REVIEW</code>' +
                '</div>' +
                '<div class="state-actions" id="stActions" role="group" aria-label="Действия из текущего состояния"></div>' +
                '</div>' +
                '<div class="state-stage">' +
                '<div class="panel state-graph-panel"><h3 class="panel-title">Граф состояний</h3><div class="state-wrap"><svg class="state-svg" id="stGraph" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Граф состояний документа"></svg></div><p class="hint state-graph-note" id="stGraphNote">Подсвечены переходы, доступные из текущего состояния.</p></div>' +
                '<div class="panel"><h3 class="panel-title">История состояний</h3><div class="state-history" id="stHistory"></div></div>' +
                '</div>' +
                '<div class="state-term" id="stTerm"></div>';
            var term = ctx.terminal('baileyes.eyes.state · DocumentService');
            host.querySelector('#stTerm').appendChild(term.node);
            var svg = host.querySelector('#stGraph');
            var hero = host.querySelector('#stHero');
            var heroName = host.querySelector('#stName');
            var heroDesc = host.querySelector('#stDesc');
            var heroCall = host.querySelector('#stCall');
            var actionsHost = host.querySelector('#stActions');
            var graphNote = host.querySelector('#stGraphNote');
            var historyHost = host.querySelector('#stHistory');
            var scenarioBtn = host.querySelector('[data-scenario]');
            var state = 'UNDER_REVIEW', busy = false, scenarioRunning = false, epoch = 0, history = [];
            var STATE_META = {
                UNDER_REVIEW: { desc: 'Документ на рассмотрении: отправьте его на подтверждение, верните на доработку или отклоните.', color: 'var(--accent)', soft: 'var(--accent-soft)' },
                AWAITING_CONFIRMATION: { desc: 'Документ ждёт подтверждения: можно подтвердить, вернуть на доработку, отклонить или вернуть на рассмотрение.', color: 'var(--violet)', soft: 'var(--violet-soft)' },
                REVISION_REQUIRED: { desc: 'Документ на доработке: отправьте его на повторное рассмотрение или отклоните.', color: 'var(--warn)', soft: 'var(--warn-soft)' },
                CONFIRMED: { desc: 'Терминальное состояние: документ подтверждён и больше не меняется.', color: 'var(--ok)', soft: 'var(--ok-soft)' },
                REJECTED: { desc: 'Терминальное состояние: документ отклонён; начните демо заново.', color: 'var(--err)', soft: 'var(--err-soft)' }
            };
            var ACTION_META = {
                review: { label: 'review()', color: 'var(--accent)' },
                sendForConfirmation: { label: 'sendForConfirmation()', color: 'var(--violet)' },
                requestChanges: { label: 'requestChanges()', color: 'var(--warn)' },
                resubmit: { label: 'resubmit()', color: 'var(--teal)' },
                confirm: { label: 'confirm()', color: 'var(--ok)' },
                reject: { label: 'reject()', color: 'var(--err)' }
            };
            function node(id) { for (var i = 0; i < STATE_NODES.length; i++) if (STATE_NODES[i].id === id) return STATE_NODES[i]; }
            function border(a, b) {
                var dx = b.cx - a.cx, dy = b.cy - a.cy;
                if (!dx && !dy) return { x: a.cx, y: a.cy };
                var sx = (a.w / 2) / Math.abs(dx || 1e-6), sy = (a.h / 2) / Math.abs(dy || 1e-6);
                var s = Math.min(sx, sy);
                return { x: a.cx + dx * s, y: a.cy + dy * s };
            }
            function drawGraph() {
                var s = '';
                STATE_NODES.forEach(function (n) { n.cx = n.x + n.w / 2; n.cy = n.y + n.h / 2; });
                var drawn = {};
                Object.keys(TRANSITIONS).forEach(function (from) {
                    Object.keys(TRANSITIONS[from]).forEach(function (act) {
                        var t = TRANSITIONS[from][act], key = from + '>' + t.to;
                        if (t.deny) return;
                        if (drawn[key]) return; drawn[key] = 1;
                        var a = node(from), b = node(t.to);
                        if (from === t.to) {
                            var selfActs = Object.keys(TRANSITIONS[from]).filter(function (k) { return TRANSITIONS[from][k].to === from; });
                            s += '<path class="st-edge" data-e="' + from + '|' + act + '" d="M' + (a.x + 26) + ',' + a.y + ' c -18,-40 ' + (a.w - 34) + ',-40 ' + (a.w - 52) + ',0" />';
                            s += '<text class="st-elbl" data-l="' + from + '|' + act + '" x="' + a.cx + '" y="' + (a.y - 7) + '">' + selfActs.join('/') + '()</text>';
                        } else {
                            var p1 = border(a, b), p2 = border(b, a);
                            var mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
                            var dx = p2.x - p1.x, dy = p2.y - p1.y, len = Math.hypot(dx, dy) || 1;
                            var bend = 26, cx = mx - dy / len * bend, cy = my + dx / len * bend;
                            s += '<path class="st-edge" data-e="' + from + '|' + act + '" d="M' + p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + ' Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1) + '" />';
                            var lx = (p1.x + 2 * cx + p2.x) / 4, ly = ((p1.y + 2 * cy + p2.y) / 4) - 4;
                            if (from === 'AWAITING_CONFIRMATION' && t.to === 'REVISION_REQUIRED') lx += 36;
                            s += '<text class="st-elbl" data-l="' + from + '|' + act + '" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '">' + act + '()</text>';
                        }
                    });
                });
                STATE_NODES.forEach(function (n) {
                    s += '<g class="st-node" data-n="' + n.id + '"><rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="9"/>' +
                        '<text x="' + n.cx + '" y="' + (n.cy + 4) + '">' + esc(n.label) + '</text></g>';
                });
                svg.innerHTML = s;
                paint();
            }
            function renderHistory() {
                if (!history.length) { historyHost.innerHTML = '<p class="hint">Пока действий не было.</p>'; return; }
                historyHost.innerHTML = history.map(function (e, i) {
                    return '<div class="state-event ' + (e.kind || 'move') + '">' +
                        '<span class="se-num">' + String(i + 1).padStart(2, '0') + '</span>' +
                        '<div class="se-body"><div class="se-top"><b>' + esc(e.act) + '</b><span class="se-flow">' + esc(e.from) + ' → ' + esc(e.to) + '</span></div>' +
                        '<div class="se-note">' + esc(e.msg) + '</div></div></div>';
                }).join('');
                historyHost.scrollTop = historyHost.scrollHeight;
            }
            function addEvent(act, from, to, deny, msg) {
                history.push({ act: act, from: from, to: to, deny: deny, kind: deny ? 'deny' : 'move', msg: msg });
                renderHistory();
            }
            function paint() {
                var meta = STATE_META[state] || STATE_META.UNDER_REVIEW;
                hero.style.setProperty('--state-color', meta.color);
                hero.style.setProperty('--state-soft', meta.soft);
                svg.style.setProperty('--state-color', meta.color);
                svg.style.setProperty('--state-soft', meta.soft);
                heroName.textContent = state;
                heroDesc.textContent = meta.desc;
                heroCall.textContent = 'Document.state = ' + state;
                Array.prototype.forEach.call(svg.querySelectorAll('.st-node'), function (g) { g.classList.toggle('current', g.getAttribute('data-n') === state); });
                Array.prototype.forEach.call(svg.querySelectorAll('.st-edge'), function (e) {
                    e.classList.toggle('out', e.getAttribute('data-e').split('|')[0] === state);
                });
                Array.prototype.forEach.call(svg.querySelectorAll('.st-elbl'), function (l) {
                    l.classList.toggle('out', l.getAttribute('data-l').split('|')[0] === state);
                });
                var available = Object.keys(TRANSITIONS[state]).filter(function (act) { return !TRANSITIONS[state][act].deny; });
                graphNote.textContent = available.length ? 'Подсвечены переходы, доступные из текущего состояния.' : 'Терминальное состояние: доступных переходов нет.';
                if (!available.length) {
                    actionsHost.innerHTML = '<p class="state-terminal">Терминальное состояние. Нажмите «сброс», чтобы начать заново.</p>';
                } else {
                    actionsHost.innerHTML = available.map(function (act) {
                        var t = TRANSITIONS[state][act], m = ACTION_META[act] || { label: act + '()', color: 'var(--accent)' };
                        return '<button class="state-act" type="button" data-act="' + act + '" style="--act-color:' + m.color + '">' +
                            '<span>' + m.label + '</span><span class="sa-to">→ ' + t.to + '</span></button>';
                    }).join('');
                    if (busy || scenarioRunning) Array.prototype.forEach.call(actionsHost.querySelectorAll('.state-act'), function (btn) { btn.disabled = true; });
                }
            }
            function setBusy(b) {
                busy = b;
                Array.prototype.forEach.call(host.querySelectorAll('.state-act'), function (btn) { btn.disabled = b; });
            }
            function flashEdge(from, act, on) {
                var e = svg.querySelector('[data-e="' + from + '|' + act + '"]');
                var l = svg.querySelector('[data-l="' + from + '|' + act + '"]');
                if (e) e.classList.toggle('hot', on); if (l) l.classList.toggle('hot', on);
            }
            function travel(from, act, done) {
                var path = svg.querySelector('[data-e="' + from + '|' + act + '"]');
                if (!path) { done(); return; }
                var dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                dot.setAttribute('r', '5.5'); dot.setAttribute('class', 'st-dot');
                svg.appendChild(dot);
                var len = path.getTotalLength(), t0 = performance.now(), dur = 700, raf;
                function step(now) {
                    var k = Math.min(1, (now - t0) / dur);
                    var pt = path.getPointAtLength(len * (0.1 + 0.9 * k));
                    dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
                    if (k < 1) raf = App.frame(step); else { dot.remove(); done(); }
                }
                raf = App.frame(step);
                ctx.onLeave(function () { cancelAnimationFrame(raf); if (dot.parentNode) dot.remove(); });
            }
            function apply(act, cb) {
                if (busy) return;
                var e = epoch, from = state, t = TRANSITIONS[from][act];
                setBusy(true);
                term.info('document.' + act + '()  →  state.' + act + '(document)', 'Document');
                if (t.deny) {
                    var n = svg.querySelector('[data-n="' + from + '"]');
                    if (n) { n.classList.remove('deny'); void n.offsetWidth; n.classList.add('deny'); }
                    hero.classList.remove('deny'); void hero.offsetWidth; hero.classList.add('deny');
                    heroCall.textContent = 'state = state.' + act + '(this) → без изменений';
                    term.warn(t.msg + '  (состояние не меняется: ' + from + ')', 'DocumentState.' + from);
                    addEvent(act + '()', from, from, true, t.msg);
                    ctx.later(600, function () {
                        if (e !== epoch) return;
                        if (n) n.classList.remove('deny');
                        hero.classList.remove('deny');
                        setBusy(false);
                        if (cb) cb();
                    });
                    return;
                }
                flashEdge(from, act, true);
                travel(from, act, function () {
                    if (e !== epoch) return;
                    term.info(t.msg, 'DocumentState.' + from);
                    term.debug('state: ' + from + ' → ' + t.to, 'Document');
                    state = t.to;
                    addEvent(act + '()', from, t.to, false, t.msg);
                    paint();
                    heroCall.textContent = 'state = state.' + act + '(this) → ' + t.to;
                    hero.classList.remove('changed'); void hero.offsetWidth; hero.classList.add('changed');
                    setBusy(false);
                    if (cb) cb();
                    ctx.later(360, function () {
                        if (e !== epoch) return;
                        flashEdge(from, act, false);
                        hero.classList.remove('changed');
                    });
                });
            }
            function scenario() {
                if (busy || scenarioRunning) return;
                reset(true);
                scenarioRunning = true;
                scenarioBtn.disabled = true;
                var e = epoch;
                term.info('=== DocumentService.processDocument() ===', 'DocumentService');
                var steps = [
                    function (n) { apply('sendForConfirmation', n); },
                    function (n) { apply('requestChanges', n); },
                    function (n) { apply('resubmit', n); },
                    function (n) { apply('sendForConfirmation', n); },
                    function (n) { apply('confirm', n); },
                    function (n) { apply('reject', n); }
                ];
                (function next(i) {
                    if (e !== epoch) return;
                    if (i >= steps.length) {
                        term.ok('=== сценарий завершён, итог: ' + state + ' ===', 'DocumentService');
                        scenarioRunning = false;
                        scenarioBtn.disabled = false;
                        setBusy(false);
                        return;
                    }
                    steps[i](function () {
                        if (e !== epoch) return;
                        ctx.later(650, function () {
                            if (e !== epoch) return;
                            next(i + 1);
                        });
                    });
                })(0);
            }
            function reset(silent) {
                epoch++;
                state = 'UNDER_REVIEW';
                scenarioRunning = false;
                scenarioBtn.disabled = false;
                setBusy(false);
                history = [{ act: 'new Document()', from: '—', to: 'UNDER_REVIEW', deny: false, kind: 'init', msg: 'Document создан, state=UNDER_REVIEW.' }];
                renderHistory();
                Array.prototype.forEach.call(svg.querySelectorAll('.hot, .deny'), function (n) { n.classList.remove('hot', 'deny'); });
                Array.prototype.forEach.call(svg.querySelectorAll('.st-dot'), function (n) { n.parentNode.removeChild(n); });
                hero.classList.remove('changed', 'deny');
                paint();
                if (!silent) { term.clear(); term.info('Document создан, state=UNDER_REVIEW', 'Document'); }
            }
            actionsHost.addEventListener('click', function (e) {
                if (scenarioRunning) return;
                var b = e.target.closest ? e.target.closest('[data-act]') : null;
                if (b && actionsHost.contains(b)) apply(b.getAttribute('data-act'));
            });
            host.querySelector('[data-scenario]').addEventListener('click', scenario);
            host.querySelector('[data-reset]').addEventListener('click', function () { reset(false); });
            host.querySelector('[data-clear]').addEventListener('click', function () { term.clear(); });
            drawGraph();
            reset(false);
        },
        code: [
            { file: 'DocumentState.java', pkg: 'baileyes.eyes.state.state.enums', src:
                    `package baileyes.eyes.state.state.enums;

import baileyes.eyes.state.dto.Document;
import lombok.extern.slf4j.Slf4j;

@Slf4j
public enum DocumentState {

    UNDER_REVIEW {

        @Override
        public DocumentState review(Document document) {
            return message("Документ уже на рассмотрении.", this);
        }

        @Override
        public DocumentState sendForConfirmation(Document document) {
            return message("Документ отправлен на подтверждение.", AWAITING_CONFIRMATION);
        }

        @Override
        public DocumentState requestChanges(Document document) {
            return message("Документ отправлен на доработку.", REVISION_REQUIRED);
        }

        @Override
        public DocumentState resubmit(Document document) {
            return message("Документ уже на рассмотрении.", this);
        }

        @Override
        public DocumentState confirm(Document document) {
            return message("Сначала отправьте документ на подтверждение.", this);
        }

        @Override
        public DocumentState reject(Document document) {
            return message("Документ отклонен.", REJECTED);
        }
    },

    AWAITING_CONFIRMATION {

        @Override
        public DocumentState review(Document document) {
            return message("Документ возвращен на рассмотрение.", UNDER_REVIEW);
        }

        @Override
        public DocumentState sendForConfirmation(Document document) {
            return message("Документ уже ждёт подтверждения.", this);
        }

        @Override
        public DocumentState requestChanges(Document document) {
            return message("Документ отправлен на доработку.", REVISION_REQUIRED);
        }

        @Override
        public DocumentState resubmit(Document document) {
            return message("Документ уже ждёт подтверждения.", this);
        }

        @Override
        public DocumentState confirm(Document document) {
            return message("Документ подтвержден.", CONFIRMED);
        }

        @Override
        public DocumentState reject(Document document) {
            return message("Документ отклонен.", REJECTED);
        }
    },

    REVISION_REQUIRED {

        @Override
        public DocumentState review(Document document) {
            return message("Документ на доработке; используйте resubmit().", this);
        }

        @Override
        public DocumentState sendForConfirmation(Document document) {
            return message("Сначала доработайте документ и отправьте его заново.", this);
        }

        @Override
        public DocumentState requestChanges(Document document) {
            return message("Документ уже на доработке.", this);
        }

        @Override
        public DocumentState resubmit(Document document) {
            return message("Документ отправлен на повторное рассмотрение.", UNDER_REVIEW);
        }

        @Override
        public DocumentState confirm(Document document) {
            return message("Документ на доработке нельзя подтвердить.", this);
        }

        @Override
        public DocumentState reject(Document document) {
            return message("Документ отклонен.", REJECTED);
        }
    },

    CONFIRMED {

        @Override
        public DocumentState review(Document document) {
            return message("Документ уже подтвержден, изменение состояния невозможно.", this);
        }

        @Override
        public DocumentState sendForConfirmation(Document document) {
            return message("Документ уже подтвержден.", this);
        }

        @Override
        public DocumentState requestChanges(Document document) {
            return message("Документ уже подтвержден, вернуть на доработку невозможно.", this);
        }

        @Override
        public DocumentState resubmit(Document document) {
            return message("Документ уже подтвержден.", this);
        }

        @Override
        public DocumentState confirm(Document document) {
            return message("Документ уже подтвержден, повторное подтверждение невозможно.", this);
        }

        @Override
        public DocumentState reject(Document document) {
            return message("Документ уже подтвержден, отклонение невозможно.", this);
        }
    },

    REJECTED {

        @Override
        public DocumentState review(Document document) {
            return message("Документ отклонен, повторное рассмотрение невозможно.", this);
        }

        @Override
        public DocumentState sendForConfirmation(Document document) {
            return message("Документ отклонен.", this);
        }

        @Override
        public DocumentState requestChanges(Document document) {
            return message("Документ отклонен, вернуть на доработку невозможно.", this);
        }

        @Override
        public DocumentState resubmit(Document document) {
            return message("Документ отклонен, повторная отправка невозможна.", this);
        }

        @Override
        public DocumentState confirm(Document document) {
            return message("Документ отклонен, его нельзя подтвердить.", this);
        }

        @Override
        public DocumentState reject(Document document) {
            return message("Документ уже отклонен.", this);
        }
    };

    private static DocumentState message(String message, DocumentState state) {
        log.info(message);
        return state;
    }

    public abstract DocumentState review(Document document);
    public abstract DocumentState sendForConfirmation(Document document);
    public abstract DocumentState requestChanges(Document document);
    public abstract DocumentState resubmit(Document document);
    public abstract DocumentState confirm(Document document);
    public abstract DocumentState reject(Document document);
}
` },
            { file: 'Document.java', pkg: 'baileyes.eyes.state.dto', src:
                    `package baileyes.eyes.state.dto;

import baileyes.eyes.state.state.enums.DocumentState;
import lombok.Getter;
import lombok.Setter;
import org.springframework.stereotype.Component;

@Setter
@Getter
@Component
public class Document {

    private DocumentState state;

    public Document() {
        this.state = DocumentState.UNDER_REVIEW;
    }

    public void review() {
        state = state.review(this);
    }

    public void sendForConfirmation() {
        state = state.sendForConfirmation(this);
    }

    public void requestChanges() {
        state = state.requestChanges(this);
    }

    public void resubmit() {
        state = state.resubmit(this);
    }

    public void confirm() {
        state = state.confirm(this);
    }

    public void reject() {
        state = state.reject(this);
    }
}
` },
            { file: 'DocumentService.java', pkg: 'baileyes.eyes.state.state', src:
                    `package baileyes.eyes.state.state;

import baileyes.eyes.state.dto.Document;
import baileyes.eyes.state.state.enums.DocumentState;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentService {

    private final Document document;

    public void processDocument() {
        log.info("Запускаем обработку документа...");
        log.info("Документ до обработки: {}", document.getState());

        document.sendForConfirmation();
        log.info("После sendForConfirmation: {}", document.getState());

        document.requestChanges();
        log.info("После requestChanges: {}", document.getState());

        document.resubmit();
        log.info("После resubmit: {}", document.getState());

        document.sendForConfirmation();
        log.info("После повторного sendForConfirmation: {}", document.getState());

        document.confirm();
        log.info("После confirm: {}", document.getState());

        log.info("Пробуем reject в терминальном состоянии...");
        document.reject();
        log.info("После reject: {}", document.getState());
    }

    /**
     * Административное изменение состояния, если бизнес-сценарий требует его снаружи.
     *
     * @param newState новое состояние документа.
     */
    public void changeDocumentState(DocumentState newState) {
        document.setState(newState);
    }
}
` }
        ]
    });

})(window.App);
