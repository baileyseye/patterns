/* ==========================================================================
   baileyes/eyes — patterns UI · ядро
   --------------------------------------------------------------------------
   Роутинг (#/id, #/?cat=..., #/?q=...), темы, поиск, терминал, подсветка,
   UML-хелперы и загрузка паттернов по требованию из patterns/<id>.js.
   Индекс и метаданные — pattern-index.js (генерируется tools/build-pattern-index.js).
   ========================================================================== */

(function (global) {
    'use strict';

    /* ----- Утилиты ----- */
    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function escapeRegExp(s) {
        return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    function pad(n, w) { w = w || 2; return String(n).padStart(w, '0'); }
    function uuid() {
        if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
    function hashCode(str) {
        var h = 0, i;
        for (i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
        return Math.abs(h);
    }
    function stamp(d) {
        d = d || new Date();
        return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '.' + pad(d.getMilliseconds(), 3);
    }
    function stripHtml(html) {
        var tmp = document.createElement('div');
        tmp.innerHTML = html || '';
        return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
    }
    function prefersReducedMotion() {
        return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    /* ----- Жизненный цикл таймеров (чтобы демо не писали в удалённый DOM) ----- */
    var _timers = [], _rafs = [], _cleanups = [];
    function later(ms, fn) { var id = setTimeout(function () { drop(_timers, id); fn(); }, ms); _timers.push(id); return id; }
    function every(ms, fn) { var id = setInterval(fn, ms); _timers.push(id); return id; }
    function frame(fn) { var id = requestAnimationFrame(fn); _rafs.push(id); return id; }
    function cancel(id) { clearTimeout(id); clearInterval(id); cancelAnimationFrame(id); drop(_timers, id); drop(_rafs, id); }
    function onLeave(fn) { _cleanups.push(fn); }
    function drop(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); }
    function teardown() {
        _timers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
        _rafs.forEach(function (id) { cancelAnimationFrame(id); });
        _timers.length = 0; _rafs.length = 0;
        while (_cleanups.length) { try { _cleanups.pop()(); } catch (e) { /* */ } }
    }

    /* ----- Терминал ----- */
    function createTerminal(title, opts) {
        opts = opts || {};
        var wrap = document.createElement('div');
        wrap.className = 'term';
        wrap.innerHTML =
            '<div class="term-bar">' +
            '<span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>' +
            '<span class="term-title">' + esc(title || 'application console') + '</span>' +
            '<button class="term-clear" type="button" aria-label="Очистить лог">очистить</button>' +
            '</div><div class="term-body" role="log" aria-live="polite" tabindex="0"></div>';
        var body = wrap.querySelector('.term-body');
        var empty = document.createElement('div');
        empty.className = 'term-empty'; empty.textContent = '// лог пуст — запустите демо';
        body.appendChild(empty);
        wrap.querySelector('.term-clear').addEventListener('click', clear);

        function clear() {
            body.innerHTML = '';
            empty = document.createElement('div');
            empty.className = 'term-empty';
            empty.textContent = '// лог очищен';
            body.appendChild(empty);
        }
        function append(html, levelClass) {
            if (empty && empty.parentNode) { body.innerHTML = ''; empty = null; }
            var line = document.createElement('div');
            line.className = 'term-line' + (levelClass ? ' ' + levelClass : '');
            line.innerHTML = html; body.appendChild(line);
            var near = body.scrollHeight - body.scrollTop - body.clientHeight < 90;
            if (near || opts.forceScroll) body.scrollTop = body.scrollHeight;
            if (opts.maxLines && body.children.length > opts.maxLines) body.removeChild(body.firstChild);
            return line;
        }
        function log(msg, level, logger) {
            level = level || 'INFO';
            var head = '<span class="ts">' + stamp() + '</span> <span class="lv lv-' + level + '">' + level.padEnd(5, ' ') + '</span> ';
            if (logger) head += '<span class="lg">' + esc(logger).padEnd(22, ' ') + '</span>: ';
            return append(head + msg, 'l-' + level);
        }
        return {
            node: wrap, body: body, log: log, clear: clear,
            info: function (m, lg) { return log(m, 'INFO', lg); },
            warn: function (m, lg) { return log(m, 'WARN', lg); },
            error: function (m, lg) { return log(m, 'ERROR', lg); },
            debug: function (m, lg) { return log(m, 'DEBUG', lg); },
            ok: function (m, lg) { return log(m, 'OK', lg); },
            raw: function (html, cls) { return append(html, cls); }
        };
    }

    /* ----- Подсветка Java ----- */
    var JAVA_KEYWORDS = ('abstract assert boolean break byte case catch char class const continue default do double ' +
        'else enum extends final finally float for goto if implements import instanceof int interface long native new ' +
        'package private protected public return short static strictfp super switch synchronized this throw throws ' +
        'transient try var void volatile while record sealed permits yield').split(' ');
    var KW_SET = {}; JAVA_KEYWORDS.forEach(function (k) { KW_SET[k] = 1; });
    var TOKEN_RE = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])*')|(@[A-Za-z_][\w.]*)|\b(\d[\d_]*(?:\.\d+)?[LlFfDd]?)\b|\b([A-Za-z_$][\w$]*)\b/g;

    function hlJava(src) {
        var out = '', last = 0, m;
        TOKEN_RE.lastIndex = 0;
        while ((m = TOKEN_RE.exec(src)) !== null) {
            out += esc(src.slice(last, m.index));
            if (m[1] != null) out += '<span class="tok-com">' + esc(m[1]) + '</span>';
            else if (m[2] != null) out += '<span class="tok-str">' + esc(m[2]) + '</span>';
            else if (m[3] != null) out += '<span class="tok-str">' + esc(m[3]) + '</span>';
            else if (m[4] != null) out += '<span class="tok-ann">' + esc(m[4]) + '</span>';
            else if (m[5] != null) out += '<span class="tok-num">' + esc(m[5]) + '</span>';
            else {
                var w = m[6];
                if (KW_SET[w]) out += '<span class="tok-kw">' + w + '</span>';
                else if (/^[A-Z]/.test(w)) out += '<span class="tok-cls">' + w + '</span>';
                else out += esc(w);
            }
            last = TOKEN_RE.lastIndex;
        }
        return out + esc(src.slice(last));
    }
    function hlJson(src) {
        return esc(src)
            .replace(/&quot;([^&]*?)&quot;(\s*:)/g, '<span class="j-key">&quot;$1&quot;</span>$2')
            .replace(/:\s*&quot;([\s\S]*?)&quot;/g, ': <span class="j-str">&quot;$1&quot;</span>')
            .replace(/\b(true|false)\b/g, '<span class="j-bool">$1</span>')
            .replace(/\bnull\b/g, '<span class="j-null">null</span>')
            .replace(/:\s*(-?\d+(?:\.\d+)?)/g, ': <span class="j-num">$1</span>');
    }

    /* ----- UML-хелперы ----- */
    var umlSeq = 0;
    function Uml(w, h) { this.w = w; this.h = h; this.n = ++umlSeq; this.body = ''; }
    Uml.prototype.box = function (x, y, w, title, stereo, rows, kind) {
        var headH = stereo ? 32 : 22, rowH = 15;
        var h = headH + (rows && rows.length ? rows.length * rowH + 6 : 6);
        var cls = 'uml-box' + (kind ? ' ' + kind : '');
        var s = '<g><rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5"/>';
        if (stereo) s += '<text class="uml-stereo" x="' + (x + w / 2) + '" y="' + (y + 13) + '" text-anchor="middle">' + esc(stereo) + '</text>';
        s += '<text class="uml-title' + (/interface|abstract/.test(stereo || '') ? ' i' : '') + '" x="' + (x + w / 2) + '" y="' + (y + (stereo ? 26 : 15)) + '" text-anchor="middle">' + esc(title) + '</text>';
        s += '<line class="uml-edge" x1="' + x + '" y1="' + (y + headH) + '" x2="' + (x + w) + '" y2="' + (y + headH) + '"/>';
        (rows || []).forEach(function (r, i) {
            s += '<text class="uml-row" x="' + (x + 9) + '" y="' + (y + headH + 12 + i * rowH) + '">' + esc(r) + '</text>';
        });
        this.body += s + '</g>';
        return { x: x, y: y, w: w, h: h, cx: x + w / 2, cy: y + h / 2 };
    };
    Uml.prototype.arrow = function (x1, y1, x2, y2, kind, label, lblDx, lblDy) {
        kind = kind || 'assoc';
        var n = this.n, dashed = (kind === 'impl' || kind === 'dep') ? ' dashed' : '';
        var spring = kind === 'spring' ? ' spring' : '';
        if (kind === 'spring') dashed = ' dashed';
        var markerEnd = '', markerStart = '';
        if (kind === 'impl' || kind === 'ext') markerEnd = ' marker-end="url(#' + n + '-tri)"';
        else if (kind === 'dep' || kind === 'assoc' || kind === 'spring') markerEnd = ' marker-end="url(#' + n + '-arr)"';
        if (kind === 'agg') markerStart = ' marker-start="url(#' + n + '-agg)"';
        if (kind === 'comp') markerStart = ' marker-start="url(#' + n + '-comp)"';
        var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1;
        var ux = dx / len, uy = dy / len;
        var sx = x1 + ux * 2, sy = y1 + uy * 2, ex = x2 - ux * 3, ey = y2 - uy * 3;
        var s = '<line class="uml-edge' + dashed + spring + '" x1="' + sx.toFixed(1) + '" y1="' + sy.toFixed(1) +
            '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '"' + markerStart + markerEnd + '/>';
        if (label) s += '<text class="uml-lbl" x="' + ((sx + ex) / 2 + (lblDx || 0)).toFixed(1) + '" y="' + ((sy + ey) / 2 + (lblDy || -5)).toFixed(1) + '" text-anchor="middle">' + esc(label) + '</text>';
        this.body += s;
    };
    Uml.prototype.html = function (ariaLabel, opts) {
        var n = this.n;
        var defs =
            '<defs>' +
            '<marker id="' + n + '-tri" class="mk-tri" markerWidth="14" markerHeight="13" refX="12.5" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M1,1 L13,6 L1,11 z"/></marker>' +
            '<marker id="' + n + '-arr" class="mk-arr" markerWidth="13" markerHeight="12" refX="11" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M1,1.5 L11,6 L1,10.5"/></marker>' +
            '<marker id="' + n + '-agg" class="mk-agg" markerWidth="16" markerHeight="13" refX="1.5" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M1.5,6 L8,1 L14.5,6 L8,11 z"/></marker>' +
            '<marker id="' + n + '-comp" class="mk-comp" markerWidth="16" markerHeight="13" refX="1.5" refY="6" orient="auto" markerUnits="userSpaceOnUse"><path d="M1.5,6 L8,1 L14.5,6 L8,11 z"/></marker>' +
            '</defs>';
        return '<div class="uml-wrap"><svg class="uml" viewBox="0 0 ' + this.w + ' ' + this.h + '" width="' + this.w + '" role="img" aria-label="' + esc(ariaLabel || 'UML-диаграмма') + '" preserveAspectRatio="xMidYMid meet">' +
            defs + this.body + '</svg></div>' + (opts && opts.legend === false ? '' : legendHtml());
    };
    function legendHtml() {
        function l(path, cls, txt) {
            return '<span><svg width="42" height="12" viewBox="0 0 42 12" aria-hidden="true"><path class="lg-line ' + (cls || '') + '" d="' + path + '"/></svg>' + txt + '</span>';
        }
        return '<div class="uml-legend">' +
            l('M2,6 H40', '', 'ассоциация / вызов') +
            l('M2,6 H40', 'd', 'реализация интерфейса (..|>)') +
            '<span><svg width="42" height="12" viewBox="0 0 42 12" aria-hidden="true"><path class="lg-line" d="M2,6 H30"/><path d="M30,1 L40,6 L30,11 z" fill="var(--panel)" stroke="var(--uml-line)" stroke-width="1.2"/></svg>наследование</span>' +
            '<span><svg width="42" height="12" viewBox="0 0 42 12" aria-hidden="true"><path d="M2,6 L9,1 L16,6 L9,11 z" fill="var(--panel)" stroke="var(--uml-line)" stroke-width="1.2"/><path class="lg-line" d="M16,6 H40"/></svg>агрегация</span>' +
            '<span><svg width="42" height="12" viewBox="0 0 42 12" aria-hidden="true"><path d="M2,6 L9,1 L16,6 L9,11 z" fill="var(--uml-line)"/><path class="lg-line" d="M16,6 H40"/></svg>композиция</span>' +
            '</div>';
    }

    /* ----- Категории, порядок, заметки ----- */
    var CATS = {
        gof: {
            title: 'Классические GoF',
            desc: 'Порождающие, структурные и поведенческие паттерны из книги «банды четырёх»',
            color: 'var(--accent)'
        },
        architecture: {
            title: 'Интеграция и данные',
            desc: 'Согласованность и агрегация данных между сервисами',
            color: 'var(--violet)'
        },
        reliability: {
            title: 'Надёжность и платформа',
            desc: 'Механизмы Spring/Kafka и приёмы устойчивости: это не GoF-паттерны, а инфраструктурные решения',
            color: 'var(--teal)'
        }
    };

    var ORDER = [
        'factory', 'adapter', 'bridge', 'decorator', 'facade', 'strategy', 'state', 'chains',
        'api-composition', 'transactional-outbox', 'transactional-inbox', 'cqrs',
        'rate-limiter', 'backpressure', 'retry-jitter', 'retry-topic', 'dead-letter-topic',
        'circuit-breaker', 'exception-handler', 'logger-starter', 'kafka-starter'
    ];
    var ORDER_POS = {};
    ORDER.forEach(function (id, i) { ORDER_POS[id] = i; });

    var NOTES = {
        'factory': {
            use: 'Нужно скрыть выбор конкретного класса от клиента (Factory Method) или создать согласованное семейство связанных продуктов (Abstract Factory).',
            avoid: 'Если продукт один и тип известен заранее, фабрика добавит лишний слой; для простой конфигурации хватит конструктора или DI-контейнера.',
            cost: 'Появляются дополнительные классы и иерархия фабрик; Abstract Factory сложно расширять новым видом продукта без правки интерфейса.',
            related: ['strategy', 'adapter']
        },
        'strategy': {
            use: 'Поведение выбирается по типу или ключу во время выполнения и должно легко расширяться новым вариантом.',
            avoid: 'Если вариантов один-два и они не меняются, switch или if проще; не подменяйте стратегией состояние самого объекта — для этого есть State.',
            cost: 'Клиент должен знать, какую стратегию выбрать; растёт число классов; выбор через Map нужно валидировать.',
            related: ['state', 'chains', 'factory']
        },
        'state': {
            use: 'У объекта есть явный жизненный цикл, а допустимые действия и переходы зависят от текущего состояния.',
            avoid: 'Для пары независимых флагов состояние не нужно; не используйте State как замену простому enum без переходов.',
            cost: 'Число классов и методов растёт вместе с числом состояний; переходы нужно держать в одном месте и покрывать тестами.',
            related: ['strategy', 'chains']
        },
        'chains': {
            use: 'Запрос должен пройти последовательность обработчиков, порядок которых задаётся конфигурацией и может меняться.',
            avoid: 'Если обработка линейная и шагов мало, явный вызов из сервиса читается проще; не превращайте цепочку в скрытую бизнес-логику без логирования.',
            cost: 'Трудно понять, где меняется DTO; нужен контроль порядка через @Order; ошибка в середине цепочки требует понятной диагностики.',
            related: ['strategy', 'decorator']
        },
        'adapter': {
            use: 'Нужно подключить несовместимый legacy- или чужой API, не меняя клиента и исходный класс.',
            avoid: 'Не маскируйте адаптером проблемы дизайна, которые стоит исправить в самом классе; не смешивайте адаптацию с бизнес-логикой.',
            cost: 'Дополнительный слой маппинга и тестов; адаптеры накапливаются, если внешний контракт постоянно меняется.',
            related: ['facade', 'bridge', 'decorator']
        },
        'bridge': {
            use: 'Нужно независимо расширять абстракцию и реализацию, не создавая комбинацию подклассов.',
            avoid: 'Если иерархия одна и меняется редко, Bridge усложняет структуру; не путайте с Adapter, который подключает готовый несовместимый класс.',
            cost: 'Больше интерфейсов и связей; выбор реализации через @Qualifier нужно явно документировать.',
            related: ['adapter', 'strategy', 'decorator']
        },
        'decorator': {
            use: 'Нужно добавлять обязанности объекту в runtime, комбинируя независимые возможности без 2^N подклассов.',
            avoid: 'Если цепочка обёрток фиксирована и коротка, проще явный вызов; не путайте с Proxy, который контролирует доступ, а не расширяет поведение.',
            cost: 'Много мелких классов; порядок обёрток влияет на результат; отладка стека вызовов сложнее.',
            related: ['adapter', 'bridge', 'facade']
        },
        'facade': {
            use: 'Клиенту нужна одна точка входа к группе подсистем, а детали их взаимодействия стоит скрыть.',
            avoid: 'Не превращайте фасад в «божественный класс» со всей логикой; если клиенту нужны тонкие возможности подсистем, фасад только мешает.',
            cost: 'Фасад может разрастись и стать узким местом; нужна дисциплина, чтобы не протаскивать сквозь него всё подряд.',
            related: ['api-composition', 'adapter', 'decorator']
        },
        'api-composition': {
            use: 'Клиенту нужны данные нескольких сервисов, и вы хотите склеить их на сервере, а не заставлять клиента делать N запросов.',
            avoid: 'Если данные принадлежат одному сервису, не плодите агрегатор; при строгой консистентности подумайте о CQRS или материализованном представлении.',
            cost: 'Запрос зависит от доступности всех источников; нужны таймауты, частичный результат и явная деградация.',
            related: ['facade', 'cqrs', 'transactional-outbox']
        },
        'transactional-outbox': {
            use: 'Нужно атомарно изменить БД и гарантированно отправить событие в Kafka, не теряя его при падении приложения.',
            avoid: 'Если брокер и БД не требуют согласованности или событие не критично, outbox усложняет систему.',
            cost: 'Таблица outbox, relay-процесс, очистка старых событий; доставка at-least-once — потребитель обязан дедуплицировать.',
            related: ['transactional-inbox', 'kafka-starter', 'retry-topic']
        },
        'transactional-inbox': {
            use: 'Потребитель должен быть идемпотентным при повторной доставке сообщений.',
            avoid: 'Если сообщения не повторяются или операция естественно идемпотентна, inbox может быть избыточен.',
            cost: 'Дополнительная таблица и транзакция на каждое сообщение; нужно следить за очисткой inbox и уникальностью messageId.',
            related: ['transactional-outbox', 'dead-letter-topic', 'retry-topic']
        },
        'rate-limiter': {
            use: 'Нужно защитить API или сервис от всплесков и задать справедливый лимит на пользователя, IP или tenant.',
            avoid: 'Rate limiter не спасёт медленный downstream и не заменит backpressure; для распределённых лимитов нужен общий стор, например Redis.',
            cost: 'In-memory лимит работает только на инстанс; Redis добавляет сетевую задержку и точку отказа; 429 нужно ретраить с Retry-After.',
            related: ['backpressure', 'retry-jitter', 'circuit-breaker']
        },
        'retry-jitter': {
            use: 'Временный сбой сети или сервиса можно переждать; нужны повторы с задержкой и разбросом, чтобы не устроить retry storm.',
            avoid: 'Не повторяйте неидемпотентные операции и не ретрайте 4xx; если операция долгая или блокирующая, лучше асинхронный retry topic.',
            cost: 'Увеличивает время ответа и нагрузку; нужны лимит попыток, таймауты и классификация ошибок.',
            related: ['retry-topic', 'dead-letter-topic', 'circuit-breaker']
        },
        'dead-letter-topic': {
            use: 'Ядовитое сообщение не должно навсегда блокировать партицию; ошибку нужно сохранить и разобрать позже.',
            avoid: 'Не используйте DLT как свалку без replay-процесса и алертов; не отправляйте туда ожидаемые валидационные ошибки без анализа.',
            cost: 'Нужен мониторинг DLT, ручной или автоматический replay и хранение причины ошибки; иначе сообщения тихо теряются.',
            related: ['retry-topic', 'retry-jitter', 'kafka-starter']
        },
        'retry-topic': {
            use: 'Нужны неблокирующие повторы в Kafka: основной consumer продолжает обрабатывать другие сообщения.',
            avoid: 'Для обычных HTTP-вызовов проще Retry + Jitter; не плодите retry-топики без ограничения попыток и DLT.',
            cost: 'Дополнительные топики и задержки; сообщения могут приходить не по порядку; нужен DLT и наблюдаемость.',
            related: ['dead-letter-topic', 'retry-jitter', 'transactional-inbox']
        },
        'backpressure': {
            use: 'Поток задач может превысить возможности ограниченного пула или очереди — нужно явно отклонять или притормаживать продюсера.',
            avoid: 'Backpressure не заменяет rate limiter для внешних клиентов; при неограниченной очереди память и латентность растут незаметно.',
            cost: 'Выбор rejection policy меняет семантику (потеря, отказ, блокировка); нужна метрика глубины очереди и алерты.',
            related: ['rate-limiter', 'retry-jitter']
        },
        'circuit-breaker': {
            use: 'Есть нестабильный внешний вызов, и нужно быстро отдавать ошибку, не добивая упавший сервис.',
            avoid: 'Для локальных операций без сети breaker не нужен; не ставьте слишком низкий порог на редкий трафик.',
            cost: 'Нужно подобрать окно, порог и wait-duration; появляется состояние, метрики и риск ложного OPEN.',
            related: ['retry-jitter', 'rate-limiter']
        },
        'exception-handler': {
            use: 'Нужен единый формат ошибок API и централизованное управление HTTP-статусами через @RestControllerAdvice.',
            avoid: 'Не превращайте advice в свалку бизнес-логики; ожидаемую валидацию лучше возвращать явным ответом, а не исключением.',
            cost: 'Порядок @Order и конфликтующие хендлеры требуют контроля; легко случайно скрыть stack trace или утечь детали ошибки.',
            related: ['circuit-breaker', 'logger-starter']
        },
        'logger-starter': {
            use: 'Нужен единый формат HTTP- и сервисных логов без правки бизнес-кода.',
            avoid: 'Не логируйте чувствительные данные и не завязывайте логи на бизнес-состояние; для точечной диагностики обычного лога достаточно.',
            cost: 'AOP-обёртка добавляет накладные расходы; цвета в логах не заменяют структурированный JSON и trace-id.',
            related: ['exception-handler', 'kafka-starter']
        },
        'kafka-starter': {
            use: 'Нужно разобрать базовые настройки Spring Kafka: acks и ISR, группы потребителей, broadcast и миграцию consumer-ов.',
            avoid: 'Это не один паттерн, а набор механизмов; не копируйте конфиг целиком — выбирайте acks и идемпотентность под требования к потерям и дублям.',
            cost: 'Kafka даёт at-least-once и порядок только в пределах партиции; транзакции, ISR и consumer groups требуют мониторинга.',
            related: ['transactional-outbox', 'transactional-inbox', 'retry-topic', 'dead-letter-topic']
        },
        'cqrs': {
            use: 'Чтение и запись имеют разную нагрузку или модели; хочется масштабировать реплики для чтения и не перегружать primary.',
            avoid: 'Не вводите CQRS и read/write splitting без реальной нагрузки на чтение; репликация даёт lag, и не все чтения терпят устаревшие данные.',
            cost: 'Реплики и lag, read-your-writes, failover primary, отдельные пулы соединений; это CQRS-lite, а не полный CQRS с разными моделями.',
            related: ['api-composition', 'transactional-outbox']
        }
    };

    /* ----- Реестр ----- */
    var INDEX = Array.isArray(global.PATTERN_INDEX) ? global.PATTERN_INDEX : [];
    var REPO_META = global.PATTERN_META || {};
    var indexById = Object.create(null);
    INDEX.forEach(function (e) { indexById[e.id] = e; });
    var byId = Object.create(null);
    var displayCache = null;
    var orderedCache = null;

    function registerPattern(id, def) {
        def.id = id;
        if (!def.category) def.category = 'gof';
        byId[id] = def;
        displayCache = null; orderedCache = null;
        return def;
    }
    function orderedEntries() {
        if (orderedCache) return orderedCache;
        var list = INDEX.slice().sort(function (a, b) {
            var ca = Object.keys(CATS).indexOf(a.category), cb = Object.keys(CATS).indexOf(b.category);
            if (ca !== cb) return ca - cb;
            var oa = ORDER_POS[a.id] == null ? 999 : ORDER_POS[a.id];
            var ob = ORDER_POS[b.id] == null ? 999 : ORDER_POS[b.id];
            return oa - ob;
        });
        orderedCache = list;
        return list;
    }
    function displayIndex(id) {
        var list = orderedEntries();
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
        return -1;
    }
    function searchBlobFor(entry) {
        if (entry._blob) return entry._blob;
        var n = NOTES[entry.id] || {};
        var blob = ((entry.searchText || '') + ' ' + (n.use || '') + ' ' + (n.avoid || '') + ' ' + (n.cost || '')).toLowerCase();
        entry._blob = blob;
        return blob;
    }

    /* ----- Тема и метаданные ----- */
    var THEME_KEY = 'eyes-theme';
    var DEFAULT_TITLE = 'patterns · baileyes/eyes';
    var DEFAULT_DESC = 'Интерактивная визуализация паттернов и приёмов Java Spring Boot: суть, UML-структура, живые демо и исходный код из репозитория baileyes/eyes.';
    function preferredTheme() {
        var saved = null; try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
        if (saved === 'light' || saved === 'dark') return saved;
        return (global.matchMedia && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    }
    function applyTheme(t) {
        document.documentElement.setAttribute('data-theme', t);
        try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
        var btn = document.getElementById('themeToggle');
        if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', t === 'dark' ? '#0b0f14' : '#f7f9fb');
    }
    function setMeta(attr, key, content) {
        var sel = 'meta[' + attr + '="' + key + '"]';
        var el = document.head.querySelector(sel);
        if (!el) {
            el = document.createElement('meta');
            el.setAttribute(attr, key);
            document.head.appendChild(el);
        }
        el.setAttribute('content', content);
    }
    function updateMeta(title, description) {
        document.title = title;
        setMeta('name', 'description', description);
        setMeta('property', 'og:title', title);
        setMeta('property', 'og:description', description);
        setMeta('name', 'twitter:title', title);
        setMeta('name', 'twitter:description', description);
    }

    /* ----- Рендер ----- */
    var view, breadcrumbs, sideNav;
    function crumb(items) {
        breadcrumbs.innerHTML = items.map(function (it, i) {
            var last = i === items.length - 1;
            var sep = i ? '<span class="sep" aria-hidden="true">/</span>' : '';
            if (last) return sep + '<span class="cur" aria-current="page">' + esc(it.label) + '</span>';
            return sep + '<a href="' + it.href + '">' + esc(it.label) + '</a>';
        }).join('');
    }
    function highlight(text, q) {
        if (!q) return esc(text);
        var re = new RegExp('(' + escapeRegExp(q) + ')', 'gi');
        var out = '', last = 0, m;
        while ((m = re.exec(text)) !== null) {
            out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
            last = m.index + m[0].length;
            if (m.index === re.lastIndex) re.lastIndex++;
        }
        return out + esc(text.slice(last));
    }
    function renderHome(params) {
        params = params || {};
        var catKey = params.cat && CATS[params.cat] ? params.cat : null;
        var q = params.q || '';
        crumb(catKey ? [{ label: 'Главная', href: '#/' }, { label: CATS[catKey].title, href: '#/?cat=' + catKey }] : [{ label: 'Главная', href: '#/' }]);
        updateMeta(catKey ? CATS[catKey].title + ' · patterns · baileyes/eyes' : DEFAULT_TITLE,
            catKey ? CATS[catKey].title + ': ' + CATS[catKey].desc + '.' : DEFAULT_DESC);
        var input = document.getElementById('search');
        if (input && input.value !== q) input.value = q;

        var ordered = orderedEntries();
        var javaFiles = REPO_META.javaFiles || '—';
        view.innerHTML =
            '<section class="hero"><h1>Паттерны и приёмы в Java&nbsp;Spring&nbsp;Boot</h1>' +
            '<p>Интерактивная визуализация репозитория <code>baileyes/eyes</code>: для каждого материала — суть, ' +
            'UML-структура, работающее JS-демо и Java-код из папок-примеров. ' +
            'Фронтенд статический и работает без бэкенда.</p>' +
            '<div class="hero-stats"><span class="stat"><b>' + ordered.length + '</b> карточек</span>' +
            '<span class="stat"><b>' + Object.keys(CATS).length + '</b> полки</span>' +
            '<span class="stat"><b>' + javaFiles + '</b> Java-файлов в примерах</span>' +
            '<span class="stat"><b>0</b> сборщиков</span></div>' +
            '<nav class="hero-routes" aria-label="С чего начать">' +
            '<span>С чего начать:</span>' +
            '<a href="#/strategy">GoF: Strategy</a>' +
            '<a href="#/api-composition">Интеграция: API Composition</a>' +
            '<a href="#/rate-limiter">Надёжность: Rate Limiter</a>' +
            '<a href="#/facade">Ещё: Facade</a>' +
            '</nav></section>' +
            (catKey ? '<div class="group-filter"><span>Полка: <b>' + esc(CATS[catKey].title) + '</b></span><a href="#/">← все полки</a></div>' : '') +
            '<div id="searchSummary" class="search-summary" aria-live="polite" hidden></div>' +
            '<div id="groups"></div><div id="homeEmpty" class="empty" hidden></div>';

        var groupsHost = view.querySelector('#groups');
        Object.keys(CATS).forEach(function (key) {
            if (catKey && key !== catKey) return;
            var list = ordered.filter(function (e) { return e.category === key; });
            if (!list.length) return;
            var cat = CATS[key];
            var sec = document.createElement('section');
            sec.className = 'group c-' + key;
            sec.innerHTML = '<div class="group-head"><h2><span class="dot" aria-hidden="true"></span>' + esc(cat.title) + '</h2>' +
                '<p>' + esc(cat.desc) + ' · ' + list.length + ' шт.</p></div><div class="grid">' + list.map(cardHtml).join('') + '</div>';
            groupsHost.appendChild(sec);
        });
        Array.prototype.forEach.call(view.querySelectorAll('.card'), function (c) {
            c.addEventListener('click', function () { location.hash = '#/' + c.getAttribute('data-id'); });
        });
        applySearch(input ? input.value : q);
        syncSidebar();
    }
    function cardHtml(e) {
        var idx = displayIndex(e.id) + 1, cat = CATS[e.category] || CATS.gof;
        var classes = e.javaClasses || [];
        var chips = classes.slice(0, 4).map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('');
        var rest = classes.length - 4;
        if (rest > 0) chips += '<span class="chip more">+' + rest + '</span>';
        return '<button type="button" class="card" data-id="' + esc(e.id) + '" style="--dotc:' + cat.color + '">' +
            '<div class="card-top"><span class="card-idx">' + pad(idx) + '</span><h3>' + esc(e.title) + '</h3></div>' +
            '<div class="sub" data-role="sub">' + esc(e.subtitle) + '</div><div class="chips">' + chips + '</div></button>';
    }
    function notesHtml(id) {
        var n = NOTES[id];
        if (!n) return '';
        var related = (n.related || []).map(function (rid) {
            var target = indexById[rid];
            return target ? '<a class="inline-link" href="#/' + rid + '">' + esc(target.title) + '</a>' : '';
        }).filter(Boolean).join(', ');
        return '<div class="pattern-notes">' +
            '<div class="note-card"><h3>Когда применять</h3><p>' + esc(n.use) + '</p></div>' +
            '<div class="note-card"><h3>Когда не применять</h3><p>' + esc(n.avoid) + '</p></div>' +
            '<div class="note-card"><h3>Цена</h3><p>' + esc(n.cost) + '</p></div>' +
            '<div class="note-card note-related"><h3>Связи</h3><p>' + (related || 'Нет прямых связей') + '</p></div>' +
            '</div>';
    }
    function renderPattern(id) {
        var p = byId[id];
        if (!p) { renderHome({}); return; }
        var e = indexById[id] || {};
        var cat = CATS[p.category] || CATS.gof;
        var idx = displayIndex(id);
        var classes = p.javaClasses || e.javaClasses || [];
        updateMeta(p.title + ' · patterns · baileyes/eyes', p.subtitle || DEFAULT_DESC);
        crumb([{ label: 'Главная', href: '#/' }, { label: cat.title, href: '#/?cat=' + p.category }, { label: p.title, href: '#/' + p.id }]);
        var chipHtml = classes.map(function (c, i) {
            return '<span class="chip' + (i >= 6 ? ' is-hidden' : '') + '">' + esc(c) + '</span>';
        }).join('');
        var moreBtn = classes.length > 6
            ? '<button type="button" class="chip-toggle" id="chipsToggle" aria-expanded="false">ещё ' + (classes.length - 6) + '</button>'
            : '';
        view.innerHTML =
            '<header class="p-head"><div class="row"><span class="badge b-' + p.category + '">' + esc(cat.title) + '</span>' +
            '<span class="hash">#/' + esc(p.id) + '</span><span class="card-idx">позиция ' + pad(idx + 1) + ' из ' + orderedEntries().length + '</span></div>' +
            '<h1>' + esc(p.title) + '</h1><p class="sub">' + esc(p.subtitle) + '</p>' +
            '<div class="kv" id="classChips">' + chipHtml + moreBtn + '</div></header>' +
            '<nav class="toc" aria-label="Разделы материала">' +
            '<button type="button" data-scroll="sec-essence">① Суть</button>' +
            '<button type="button" data-scroll="sec-structure">② Структура</button>' +
            '<button type="button" data-scroll="sec-demo">③ Демо</button>' +
            '<button type="button" data-scroll="sec-code">④ Код</button></nav>' +
            '<section class="section" id="sec-essence"><h2><span class="ic">①</span>Суть паттерна</h2><div class="lead">' + (p.essence || '') + '</div>' + notesHtml(p.id) + '</section>' +
            '<section class="section" id="sec-structure"><h2><span class="ic">②</span>Структура классов</h2><div id="diagramHost"></div></section>' +
            '<section class="section" id="sec-demo"><h2><span class="ic">③</span>Интерактивное демо</h2><div id="demoHost" class="demo-grid"></div></section>' +
            '<section class="section" id="sec-code"><h2><span class="ic">④</span>Java-код</h2><div id="codeHost"></div><p class="hint code-note">Сниппеты синхронизированы с файлами в папке примера; примеры не входят в корневую Gradle-сборку.</p></section>' +
            '<nav class="pager" id="pager" aria-label="Соседние материалы"></nav><a class="pager-home" href="#/">← На главную</a>';

        var dh = view.querySelector('#diagramHost');
        if (typeof p.diagram === 'function') p.diagram(dh);
        var demoHost = view.querySelector('#demoHost');
        var ctx = {
            terminal: createTerminal, esc: esc, uuid: uuid, later: later, every: every,
            frame: frame, cancel: cancel, onLeave: onLeave, hashCode: hashCode,
            stamp: stamp, hlJson: hlJson, hlJava: hlJava, pattern: p, host: demoHost
        };
        if (typeof p.demo === 'function') p.demo(demoHost, ctx);
        renderCodeTabs(view.querySelector('#codeHost'), p.code || []);

        view.querySelectorAll('.toc button[data-scroll]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var sec = document.getElementById(btn.getAttribute('data-scroll'));
                if (sec) sec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            });
        });
        var chipsToggle = view.querySelector('#chipsToggle');
        if (chipsToggle) {
            chipsToggle.addEventListener('click', function () {
                var hidden = view.querySelectorAll('#classChips .chip.is-hidden, #classChips .chip.extra-shown');
                var chips = view.querySelectorAll('#classChips .chip');
                var expanded = chipsToggle.getAttribute('aria-expanded') === 'true';
                Array.prototype.forEach.call(chips, function (chip, i) {
                    if (i >= 6) chip.classList.toggle('is-hidden', expanded);
                });
                chipsToggle.setAttribute('aria-expanded', String(!expanded));
                chipsToggle.textContent = expanded ? 'ещё ' + (classes.length - 6) : 'свернуть';
            });
        }

        var order = orderedEntries();
        var prev = order[(idx - 1 + order.length) % order.length];
        var next = order[(idx + 1) % order.length];
        view.querySelector('#pager').innerHTML =
            '<a href="#/' + prev.id + '"><span class="dir">← предыдущий</span><span class="nm">' + esc(prev.title) + '</span></a>' +
            '<a class="next" href="#/' + next.id + '"><span class="dir">следующий →</span><span class="nm">' + esc(next.title) + '</span></a>';
        syncSidebar();
        global.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
    function renderLoading(e) {
        crumb([{ label: 'Главная', href: '#/' }, { label: CATS[e.category].title, href: '#/?cat=' + e.category }, { label: e.title, href: '#/' + e.id }]);
        updateMeta(e.title + ' · patterns · baileyes/eyes', e.subtitle || DEFAULT_DESC);
        view.innerHTML = '<header class="p-head"><div class="row"><span class="badge b-' + e.category + '">' + esc(CATS[e.category].title) + '</span>' +
            '<span class="hash">#/' + esc(e.id) + '</span></div><h1>' + esc(e.title) + '</h1><p class="sub">' + esc(e.subtitle) + '</p></header>' +
            '<p class="hint loading-note" role="status">Загрузка демо и кода…</p>';
    }
    function copyText(text, cb) {
        function fallback() {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            document.body.removeChild(ta);
            cb(ok);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { cb(true); }, fallback);
        } else fallback();
    }
    function renderCodeTabs(host, files) {
        if (!files.length) { host.innerHTML = '<p class="hint">Код не задан.</p>'; return; }
        var tabsId = 'ct-' + (++umlSeq);
        host.innerHTML =
            '<div class="code-tabs" role="tablist" aria-label="Файлы примера">' +
            files.map(function (f, i) { return '<button type="button" role="tab" id="' + tabsId + '-t' + i + '" class="code-tab" aria-selected="' + (i === 0) + '" aria-controls="' + tabsId + '-p' + i + '" tabindex="' + (i === 0 ? 0 : -1) + '">' + esc(f.file) + '</button>'; }).join('') +
            '</div>' +
            files.map(function (f, i) {
                return '<div role="tabpanel" class="code-panel" id="' + tabsId + '-p' + i + '" aria-labelledby="' + tabsId + '-t' + i + '"' + (i ? ' hidden' : '') + ' tabindex="0">' +
                    '<div class="code-head"><span class="pkg">' + esc(f.pkg || '') + '</span><button type="button" class="copy-btn" data-i="' + i + '" aria-label="Скопировать ' + esc(f.file) + '">копировать</button></div>' +
                    '<pre class="code" tabindex="0"><code>' + hlJava(f.src) + '</code></pre></div>';
            }).join('');
        var tabs = Array.prototype.slice.call(host.querySelectorAll('[role="tab"]'));
        function select(i, focus) {
            tabs.forEach(function (t, k) {
                t.setAttribute('aria-selected', String(k === i));
                t.tabIndex = k === i ? 0 : -1;
                host.querySelector('#' + tabsId + '-p' + k).hidden = (k !== i);
            });
            if (focus) tabs[i].focus();
        }
        tabs.forEach(function (t, i) {
            t.addEventListener('click', function () { select(i, false); });
            t.addEventListener('keydown', function (e) {
                var k = null;
                if (e.key === 'ArrowRight') k = (i + 1) % tabs.length;
                else if (e.key === 'ArrowLeft') k = (i - 1 + tabs.length) % tabs.length;
                else if (e.key === 'Home') k = 0;
                else if (e.key === 'End') k = tabs.length - 1;
                if (k !== null) { e.preventDefault(); select(k, true); }
            });
        });
        Array.prototype.forEach.call(host.querySelectorAll('.copy-btn'), function (btn) {
            btn.addEventListener('click', function () {
                var src = files[Number(btn.getAttribute('data-i'))].src;
                copyText(src, function (ok) {
                    btn.textContent = ok ? 'скопировано' : 'не удалось';
                    btn.classList.toggle('done', ok);
                    setTimeout(function () { btn.textContent = 'копировать'; btn.classList.remove('done'); }, 1400);
                });
            });
        });
    }

    /* ----- Сайдбар, поиск ----- */
    function buildSidebar() {
        var html = '<a class="side-link" href="#/" data-home="1"><span class="n">⌂</span>Главная</a>';
        var ordered = orderedEntries();
        Object.keys(CATS).forEach(function (catKey) {
            var list = ordered.filter(function (e) { return e.category === catKey; });
            if (!list.length) return;
            html += '<div class="side-group" data-cat="' + catKey + '"><h3>' + esc(CATS[catKey].title) + '</h3>';
            list.forEach(function (e) {
                html += '<a class="side-link" href="#/' + e.id + '" data-id="' + e.id + '">' +
                    '<span class="n">' + pad(displayIndex(e.id) + 1) + '</span>' + esc(e.title) + '</a>';
            });
            html += '</div>';
        });
        html += '<div id="sideEmpty" class="side-empty" hidden>Ничего не найдено</div>';
        sideNav.innerHTML = html;
    }
    function syncSidebar() {
        var r = parseHash();
        var cur = r.path;
        Array.prototype.forEach.call(sideNav.querySelectorAll('.side-link'), function (a) {
            var isCur = a.getAttribute('data-id') ? a.getAttribute('data-id') === cur : (!cur && a.getAttribute('data-home'));
            if (isCur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
    }
    function replaceHomeHash(catKey, q) {
        var parts = [];
        if (catKey) parts.push('cat=' + encodeURIComponent(catKey));
        if (q) parts.push('q=' + encodeURIComponent(q));
        var h = '#/' + (parts.length ? '?' + parts.join('&') : '');
        if (location.hash !== h) history.replaceState(null, '', h);
    }
    function applySearch(q) {
        q = (q || '').trim().toLowerCase();
        var cards = view.querySelectorAll('.card');
        var matchCount = 0;
        Array.prototype.forEach.call(cards, function (c) {
            var id = c.getAttribute('data-id');
            var entry = indexById[id];
            var blob = entry ? searchBlobFor(entry) : '';
            var hit = !q || blob.indexOf(q) >= 0;
            c.classList.toggle('hidden', !hit);
            if (hit) matchCount++;
            var sub = c.querySelector('[data-role="sub"]');
            if (sub && entry) sub.innerHTML = hit ? highlight(entry.subtitle, q) : esc(entry.subtitle);
        });
        Array.prototype.forEach.call(view.querySelectorAll('.group'), function (g) {
            g.style.display = g.querySelector('.card:not(.hidden)') ? '' : 'none';
        });
        var summary = document.getElementById('searchSummary');
        var empty = document.getElementById('homeEmpty');
        var total = cards.length;
        if (summary) {
            if (q) {
                summary.hidden = false;
                summary.textContent = 'Найдено: ' + matchCount + ' из ' + total + (matchCount === 0 ? ' — попробуйте другой запрос' : '');
            } else {
                summary.hidden = true;
                summary.textContent = '';
            }
        }
        if (empty) {
            empty.hidden = matchCount > 0 || total === 0;
            empty.textContent = q ? 'Ничего не найдено по запросу «' + q + '»' : 'Ничего не найдено';
        }
        // sidebar
        var visibleSide = 0;
        Array.prototype.forEach.call(sideNav.querySelectorAll('.side-link[data-id]'), function (a) {
            var entry = indexById[a.getAttribute('data-id')];
            var hit = !q || (entry && searchBlobFor(entry).indexOf(q) >= 0);
            a.classList.toggle('hidden', !hit);
            if (hit) visibleSide++;
        });
        Array.prototype.forEach.call(sideNav.querySelectorAll('.side-group'), function (g) {
            g.style.display = g.querySelector('.side-link[data-id]:not(.hidden)') ? '' : 'none';
        });
        var sideEmpty = document.getElementById('sideEmpty');
        if (sideEmpty) sideEmpty.hidden = !q || visibleSide > 0;
    }

    /* ----- Мобильное меню ----- */
    var lastFocusBeforeSidebar = null;
    function setSidebar(open) {
        var sb = document.getElementById('sidebar'), bd = document.getElementById('backdrop'), bg = document.getElementById('burger');
        if (!sb || !bd || !bg) return;
        var wasOpen = sb.classList.contains('open');
        if (open === wasOpen) return;
        sb.classList.toggle('open', open);
        bd.hidden = !open;
        requestAnimationFrame(function () { bd.classList.toggle('show', open); });
        bg.setAttribute('aria-expanded', String(open));
        if (open) {
            lastFocusBeforeSidebar = document.activeElement;
            var first = sb.querySelector('.side-link');
            if (first) first.focus();
        } else if (lastFocusBeforeSidebar && document.body.contains(lastFocusBeforeSidebar)) {
            lastFocusBeforeSidebar.focus();
            lastFocusBeforeSidebar = null;
        }
    }
    function trapSidebarFocus(e) {
        var sb = document.getElementById('sidebar');
        if (!sb || !sb.classList.contains('open')) return;
        var nodes = Array.prototype.filter.call(sb.querySelectorAll('a, button'), function (el) { return el.offsetParent !== null; });
        if (!nodes.length) return;
        var first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
        else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
        else if (!sb.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
    }

    /* ----- Роутинг и загрузка ----- */
    function parseHash() {
        var raw = location.hash.replace(/^#\/?/, '');
        var qi = raw.indexOf('?');
        var path = (qi < 0 ? raw : raw.slice(0, qi)).trim();
        if (path.slice(-1) === '/') path = path.slice(0, -1);
        var params = {};
        if (qi >= 0) {
            raw.slice(qi + 1).split('&').forEach(function (part) {
                if (!part) return;
                var eq = part.indexOf('=');
                var k = eq < 0 ? part : part.slice(0, eq);
                var v = eq < 0 ? '' : part.slice(eq + 1);
                try { params[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); }
                catch (e) { params[k] = v; }
            });
        }
        return { path: path, params: params };
    }
    function currentHash() { return parseHash().path; }
    var routeSeq = 0;
    function loadPattern(id, done) {
        var s = document.createElement('script');
        s.src = 'patterns/' + encodeURIComponent(id) + '.js';
        s.async = true;
        s.onload = function () { done(!!byId[id]); };
        s.onerror = function () { done(false); };
        document.head.appendChild(s);
    }
    function route() {
        teardown(); setSidebar(false);
        var seq = ++routeSeq;
        var r = parseHash();
        if (!r.path) { renderHome(r.params); return; }
        var e = indexById[r.path];
        if (!e) { renderHome({}); return; }
        if (byId[r.path]) { renderPattern(r.path); return; }
        renderLoading(e);
        loadPattern(r.path, function (ok) {
            if (seq !== routeSeq) return;
            if (ok) renderPattern(r.path);
            else {
                updateMeta(e.title + ' · patterns · baileyes/eyes', e.subtitle || DEFAULT_DESC);
                view.innerHTML = '<header class="p-head"><h1>' + esc(e.title) + '</h1><p class="sub">' + esc(e.subtitle) + '</p></header>' +
                    '<div class="empty">Не удалось загрузить модуль <code>patterns/' + esc(e.id) + '.js</code>. Проверьте, что файл существует рядом с index.html.</div>';
            }
        });
    }
    function boot() {
        view = document.getElementById('view');
        breadcrumbs = document.getElementById('breadcrumbs');
        sideNav = document.getElementById('sideNav');
        applyTheme(preferredTheme());
        buildSidebar();
        document.getElementById('themeToggle').addEventListener('click', function () {
            applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
        });
        document.getElementById('burger').addEventListener('click', function () {
            setSidebar(!document.getElementById('sidebar').classList.contains('open'));
        });
        document.getElementById('backdrop').addEventListener('click', function () { setSidebar(false); });
        var searchInput = document.getElementById('search');
        searchInput.addEventListener('input', function () {
            var q = searchInput.value;
            var r = parseHash();
            if (r.path && (indexById[r.path] || byId[r.path])) {
                location.hash = '#/?q=' + encodeURIComponent(q);
            } else {
                var catKey = r.params.cat && CATS[r.params.cat] ? r.params.cat : null;
                replaceHomeHash(catKey, q.trim());
                applySearch(q);
            }
        });
        document.addEventListener('keydown', function (e) {
            var tag = (e.target.tagName || '').toLowerCase();
            var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
            if ((e.key === '/' || e.code === 'Slash') && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault(); searchInput.focus(); searchInput.select();
            }
            if (e.key === 'Escape') {
                if (document.activeElement === searchInput) { searchInput.value = ''; applySearch(''); }
                setSidebar(false);
            }
            if (e.key === 'Tab') trapSidebarFocus(e);
        });
        global.addEventListener('hashchange', route);
        route();
    }

    /* ----- Публичный API (для модулей паттернов) ----- */
    global.App = {
        esc: esc, uuid: uuid, pad: pad, hashCode: hashCode, stamp: stamp,
        later: later, every: every, frame: frame, cancel: cancel, onLeave: onLeave,
        terminal: createTerminal, hlJava: hlJava, hlJson: hlJson, Uml: Uml,
        registerPattern: registerPattern, CATS: CATS
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(window);
