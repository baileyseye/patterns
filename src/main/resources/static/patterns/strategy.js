/* ==========================================================================
   Паттерн: strategy
   Загружается по требованию из app.js (роутинг #/strategy)
   ========================================================================== */
(function (App) {
    'use strict';
    var esc = App.esc, Uml = App.Uml;
    function put(host, uml, caption) {
        host.innerHTML = uml.html() + (caption ? '<p class="hint uml-caption" style="margin-top:10px">' + caption + '</p>' : '');
    }

/* ===== 1. STRATEGY ===== */
    App.registerPattern('strategy', {
        title: 'Strategy', subtitle: 'Map<Animals, AnimalStrategy> вместо switch: новая стратегия не меняет getAnimal()', category: 'gof',
        javaClasses: ['AnimalStrategy', 'CatStrategy', 'DogStrategy', 'AnimalContext', 'AnimalService', 'Cat', 'Dog', 'Animals'],
        essence: '<p><strong>Strategy</strong> заменяет ветвление по типу на объект-стратегию: ' +
            '<code>AnimalContext</code> хранит <code>Map&lt;Animals, AnimalStrategy&gt;</code> и делает один lookup — ' +
            '<code>strategies.get(type).getAnimal()</code>.</p>' +
            '<p><strong>Что это даёт:</strong> новая стратегия — это новый класс и регистрация в map, а <code>getAnimal()</code> не меняется. ' +
            'Стратегии тестируются отдельно, а неизвестный ключ даёт <code>IllegalArgumentException</code> → ' +
            '<a class="inline-link" href="#/exception-handler">HTTP 400</a>.</p>',
        diagram: function (host) {
            var u = new Uml(840, 400);
            u.box(20, 30, 250, 'AnimalContext', '@Service', ['- Map<Animals, AnimalStrategy> strategies', '- CatStrategy catStrategy', '- DogStrategy dogStrategy', '+ @PostConstruct init()', '+ getAnimal(Animals) : Object'], 'spring');
            u.box(360, 30, 210, 'AnimalStrategy', '«interface»', ['+ getAnimal() : Object'], 'iface');
            u.box(315, 160, 140, 'CatStrategy', '@Service', ['+ getAnimal() : Cat'], 'spring');
            u.box(475, 160, 140, 'DogStrategy', '@Service', ['+ getAnimal() : Dog'], 'spring');
            u.box(325, 275, 120, 'Cat', '@Entity', ['UUID id', 'String name', 'int age'], 'entity');
            u.box(485, 275, 120, 'Dog', '@Entity', ['UUID id', 'String name', 'int age'], 'entity');
            u.box(650, 30, 160, 'Animals', '«enum»', ['CAT', 'DOG']);
            u.arrow(270, 78, 360, 62, 'agg', 'strategies');
            u.arrow(370, 160, 420, 83, 'impl', '');
            u.arrow(540, 160, 500, 83, 'impl', '');
            u.arrow(385, 213, 385, 275, 'comp', 'new Cat()');
            u.arrow(545, 213, 545, 275, 'comp', 'new Dog()');
            put(host, u, 'Контекст не знает конкретный класс: <code>getAnimal(type)</code> = <code>strategies.get(type).getAnimal()</code>. Новая стратегия — новый класс, а не новая ветка switch.');
        },
        demo: function (host, ctx) {
            host.innerHTML =
                '<div class="demo-controls">' +
                '<div class="strategy-switch" role="group" aria-label="Тип животного">' +
                '<button type="button" data-animal="CAT" aria-pressed="true">🐱 CAT</button>' +
                '<button type="button" data-animal="DOG" aria-pressed="false">🐶 DOG</button>' +
                '<button type="button" data-animal="BIRD" aria-pressed="false">🐦 BIRD</button>' +
                '</div>' +
                '<button class="btn strategy-call" type="button" data-call>getAnimal(Animals.CAT)</button>' +
                '<button class="btn ok" type="button" data-add-bird>+ BirdStrategy</button>' +
                '<button class="btn ghost" type="button" data-clear>очистить</button>' +
                '</div>' +
                '<div class="strategy-compare">' +
                '<section class="strategy-card bad">' +
                '<div class="sc-head"><span class="sc-tag">без паттерна</span><h3>switch внутри AnimalContext</h3></div>' +
                '<div class="switch-code" aria-label="Пример switch внутри контекста">' +
                '<div class="switch-line" data-case="CAT"><span class="kw">case</span> CAT: <span class="ret">return new Cat();</span></div>' +
                '<div class="switch-line" data-case="DOG"><span class="kw">case</span> DOG: <span class="ret">return new Dog();</span></div>' +
                '<div class="switch-line missing" data-case="BIRD"><span class="kw">case</span> BIRD: <span class="miss">← ветки нет</span></div>' +
                '<div class="switch-line" data-case="DEFAULT"><span class="kw">default</span>: <span class="ret">throw new IllegalArgumentException(...)</span></div>' +
                '</div>' +
                '<div class="sc-foot" id="stBefore">Каждый новый тип — правка этого метода.</div>' +
                '</section>' +
                '<section class="strategy-card good">' +
                '<div class="sc-head"><span class="sc-tag">со Strategy</span><h3>Map&lt;Animals, AnimalStrategy&gt;</h3></div>' +
                '<div class="slot-map strategy-slots" id="stSlots">' +
                '<div class="slot" data-slot="CAT"><div class="k">CAT →</div><div class="v">CatStrategy</div><div class="impl">getAnimal() → new Cat()</div></div>' +
                '<div class="slot" data-slot="DOG"><div class="k">DOG →</div><div class="v">DogStrategy</div><div class="impl">getAnimal() → new Dog()</div></div>' +
                '</div>' +
                '<div class="sc-foot" id="stAfter">getAnimal(type) = strategies.get(type).getAnimal()</div>' +
                '</section>' +
                '</div>' +
                '<p class="hint strategy-demo-note">BIRD — демонстрационное расширение: в репозитории сейчас CAT и DOG. Новая стратегия — это класс <code>BirdStrategy</code> и регистрация в map.</p>' +
                '<div class="two-col strategy-output">' +
                '<div class="panel"><h4>Результат getAnimal()</h4><div id="stResult" role="status" aria-live="polite"><p class="hint">Выберите тип и нажмите getAnimal(type).</p></div></div>' +
                '<div id="stTerm"></div>' +
                '</div>';
            var term = ctx.terminal('baileyes.eyes.strategy · AnimalService');
            host.querySelector('#stTerm').appendChild(term.node);
            var result = host.querySelector('#stResult');
            var slots = host.querySelector('#stSlots');
            var before = host.querySelector('#stBefore');
            var after = host.querySelector('#stAfter');
            var addBtn = host.querySelector('[data-add-bird]');
            var callBtn = host.querySelector('[data-call]');
            var clearBtn = host.querySelector('[data-clear]');
            var typeButtons = Array.prototype.slice.call(host.querySelectorAll('[data-animal]'));
            var selected = 'CAT', birdAdded = false;
            var DATA = {
                CAT: { strategy: 'CatStrategy', entity: 'Cat', emoji: '🐱' },
                DOG: { strategy: 'DogStrategy', entity: 'Dog', emoji: '🐶' },
                BIRD: { strategy: 'BirdStrategy', entity: 'Bird', emoji: '🐦' }
            };
            function setFoot(el, text, cls) {
                el.textContent = text;
                el.className = 'sc-foot' + (cls ? ' ' + cls : '');
            }
            function paint() {
                callBtn.textContent = 'getAnimal(Animals.' + selected + ')';
                typeButtons.forEach(function (b) {
                    b.setAttribute('aria-pressed', String(b.getAttribute('data-animal') === selected));
                });
                Array.prototype.forEach.call(host.querySelectorAll('.switch-line'), function (line) {
                    line.classList.toggle('active', line.getAttribute('data-case') === selected);
                });
                Array.prototype.forEach.call(host.querySelectorAll('.slot'), function (s) {
                    var on = s.getAttribute('data-slot') === selected;
                    s.classList.toggle('active', on);
                    if (on) { s.classList.remove('pulse'); void s.offsetWidth; s.classList.add('pulse'); }
                });
                if (selected === 'BIRD' && !birdAdded) {
                    setFoot(before, 'case BIRD отсутствует — без Strategy пришлось бы менять этот switch.', 'err');
                    setFoot(after, 'ключа BIRD в map нет — getAnimal() бросит IllegalArgumentException.', 'err');
                    return;
                }
                if (selected === 'BIRD' && birdAdded) {
                    setFoot(before, 'case BIRD всё ещё отсутствует: без Strategy контекст пришлось бы менять.', 'err');
                    setFoot(after, 'BirdStrategy зарегистрирована; getAnimal() не менялся.', 'ok');
                    return;
                }
                setFoot(before, 'Ветка найдена, но каждая новая ветка живёт здесь.', 'warn');
                setFoot(after, 'Lookup по map — без ветвления; getAnimal() не меняется.', 'ok');
            }
            function call() {
                var type = selected, d = DATA[type];
                term.info('getAnimalByType(Animals.' + type + ')', 'AnimalService');
                term.info('getAnimal(Animals.' + type + ')', 'AnimalContext');
                if (type === 'BIRD' && !birdAdded) {
                    term.error('IllegalArgumentException: Unknown animal type: BIRD', 'AnimalContext');
                    result.innerHTML = '<div class="result-card error"><div class="emoji">⛔</div><div class="meta">' +
                        '<span class="err-title">java.lang.IllegalArgumentException</span>' +
                        '<span>Unknown animal type: BIRD</span>' +
                        '<span>В map нет ключа BIRD — добавьте стратегию или верните <a href="#/exception-handler">HTTP 400</a>.</span></div></div>';
                    paint();
                    return;
                }
                term.debug('strategies.get(Animals.' + type + ') → ' + d.strategy, 'AnimalContext');
                term.info(d.strategy + '.getAnimal() → new ' + d.entity + '()', d.strategy);
                term.ok('result: ' + d.entity + ' (Object)', 'AnimalService');
                result.innerHTML = '<div class="result-card"><div class="emoji">' + d.emoji + '</div><div class="meta">' +
                    '<b>' + ctx.esc(d.entity) + '</b>' +
                    '<span>' + ctx.esc(d.strategy) + '.getAnimal() → new ' + ctx.esc(d.entity) + '()</span>' +
                    '<span>AnimalContext.getAnimal(Animals.' + ctx.esc(type) + ') → Object (' + ctx.esc(d.entity) + ')</span></div></div>';
                paint();
            }
            function addBird() {
                if (birdAdded) return;
                birdAdded = true;
                var slot = document.createElement('div');
                slot.className = 'slot new';
                slot.setAttribute('data-slot', 'BIRD');
                slot.innerHTML = '<span class="new-mark">new</span><div class="k">BIRD →</div><div class="v">BirdStrategy</div><div class="impl">getAnimal() → new Bird()</div>';
                slots.appendChild(slot);
                addBtn.disabled = true;
                addBtn.textContent = 'BirdStrategy добавлена';
                term.info('new BirdStrategy()', 'Spring');
                term.debug('strategies.put(Animals.BIRD, birdStrategy)', 'AnimalContext');
                term.ok('BirdStrategy зарегистрирована; getAnimal() не изменён', 'AnimalContext');
                selected = 'BIRD';
                result.innerHTML = '<p class="hint">Новая стратегия подключена. Нажмите getAnimal(Animals.BIRD).</p>';
                paint();
            }
            function reset() {
                selected = 'CAT';
                birdAdded = false;
                Array.prototype.forEach.call(slots.querySelectorAll('[data-slot="BIRD"]'), function (n) { n.parentNode.removeChild(n); });
                addBtn.disabled = false;
                addBtn.textContent = '+ BirdStrategy';
                result.innerHTML = '<p class="hint">Выберите тип и нажмите getAnimal(type).</p>';
                paint();
            }
            typeButtons.forEach(function (b) {
                b.addEventListener('click', function () {
                    selected = b.getAttribute('data-animal');
                    result.innerHTML = '<p class="hint">Нажмите getAnimal(Animals.' + selected + '), чтобы выполнить lookup.</p>';
                    paint();
                });
            });
            callBtn.addEventListener('click', call);
            addBtn.addEventListener('click', addBird);
            clearBtn.addEventListener('click', function () { reset(); term.clear(); });
            paint();
            term.info('AnimalContext initialized: strategies={CAT, DOG}', 'AnimalContext');
        },
        code: [
            { file: 'AnimalStrategy.java', pkg: 'baileyes.eyes.strategy.service', src:
                    `package baileyes.eyes.strategy.service;

public interface AnimalStrategy {

    Object getAnimal();
}
` },
            { file: 'AnimalContext.java', pkg: 'baileyes.eyes.strategy.service.strategy', src:
                    `package baileyes.eyes.strategy.service.strategy;

import baileyes.eyes.strategy.enums.Animals;
import baileyes.eyes.strategy.service.AnimalStrategy;
import baileyes.eyes.strategy.service.strategy.subjects.CatStrategy;
import baileyes.eyes.strategy.service.strategy.subjects.DogStrategy;
import javax.annotation.PostConstruct;
import java.util.HashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AnimalContext {

    private static final String ERROR = "Unknown animal type: ";

    private final Map<Animals, AnimalStrategy> strategies = new HashMap<>();

    private final CatStrategy catStrategy;
    private final DogStrategy dogStrategy;

    @PostConstruct
    public void init() {
        strategies.put(Animals.CAT, catStrategy);
        strategies.put(Animals.DOG, dogStrategy);
    }

    public Object getAnimal(Animals animalType) {
        AnimalStrategy strategy = strategies.get(animalType);

        if (strategy != null) {
            return strategy.getAnimal();
        }

        throw new IllegalArgumentException(ERROR + animalType);
    }
}
` },
            { file: 'CatStrategy.java', pkg: 'baileyes.eyes.strategy.service.strategy.subjects', src:
                    `package baileyes.eyes.strategy.service.strategy.subjects;

import baileyes.eyes.strategy.entity.Cat;
import baileyes.eyes.strategy.service.AnimalStrategy;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class CatStrategy implements AnimalStrategy {

    @Override
    public Cat getAnimal() {
        return new Cat();
    }
}
` },
            { file: 'DogStrategy.java', pkg: 'baileyes.eyes.strategy.service.strategy.subjects', src:
                    `package baileyes.eyes.strategy.service.strategy.subjects;

import baileyes.eyes.strategy.entity.Dog;
import baileyes.eyes.strategy.service.AnimalStrategy;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class DogStrategy implements AnimalStrategy {

    @Override
    public Dog getAnimal() {
        return new Dog();
    }
}
` },
            { file: 'AnimalService.java', pkg: 'baileyes.eyes.strategy.service.impl', src:
                    `package baileyes.eyes.strategy.service.impl;

import baileyes.eyes.strategy.enums.Animals;
import baileyes.eyes.strategy.service.strategy.AnimalContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AnimalService {

    private final AnimalContext context;

    public Object getAnimalByType(Animals animalType) {
        return context.getAnimal(animalType);
    }
}
` },
            { file: 'Cat.java', pkg: 'baileyes.eyes.strategy.entity', src:
                    `package baileyes.eyes.strategy.entity;

import javax.persistence.Entity;
import javax.persistence.Id;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Cat {

    @Id
    private UUID id;
    private String name;
    private int age;
}
` },
            { file: 'Dog.java', pkg: 'baileyes.eyes.strategy.entity', src:
                    `package baileyes.eyes.strategy.entity;

import javax.persistence.Entity;
import javax.persistence.Id;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Dog {

    @Id
    private UUID id;
    private String name;
    private int age;
}
` },
            { file: 'Animals.java', pkg: 'baileyes.eyes.strategy.enums', src:
                    `package baileyes.eyes.strategy.enums;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public enum Animals {

    CAT("кот"),
    DOG("собака");

    private final String description;
}
` }
        ]
    });

})(window.App);
