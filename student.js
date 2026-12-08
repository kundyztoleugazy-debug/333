import { choices, maxScore, steps } from './assessment.js';

const qs = (selector) => document.querySelector(selector);
const landing = qs('#landing');
const workshop = qs('#workshop');
const joinForm = qs('#join-form');
const logout = qs('#logout');
const classLabel = { A: 'А', B: 'Б', V: 'В', 'А': 'А', 'Б': 'Б', 'В': 'В' };
const palette = ['event', 'motion', 'looks', 'loop', 'event', 'looks'];
const themedBackgrounds = {
  garden: ['meadow', 'forest'],
  space: ['stars', 'moon'],
  stage: ['stage', 'gallery'],
};
const html = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

let student;
let classOpen = true;
let local = {};
let step = 0;
let saveTimer;
let saveQueue = Promise.resolve(true);
let saveScheduled = false;
let pending = false;
let version = 0;
let saveMessage = '';
let notice = '';
let animation = 0;
let actionBusy = false;
let syncing = false;

const api = async (path, method = 'GET', body) => {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Не получилось подключиться.'), { result, status: response.status });
  return result;
};

function active() {
  return Boolean(student && classOpen && !['submitted', 'graded'].includes(student.status));
}

function setSession(result) {
  student = result.student;
  classOpen = result.classOpen;
  local = { ...student.data };
  step = student.step;
  pending = false;
  saveMessage = '';
}

function picker(group, field, label, exclude) {
  const options = Object.entries(choices[group]);
  const recommended = group === 'background' ? themedBackgrounds[local.theme] : undefined;
  if (recommended) options.sort(([left], [right]) => Number(recommended.includes(right)) - Number(recommended.includes(left)));
  return `<fieldset class="pick-group" ${active() ? '' : 'disabled'}>
    <legend>${label}</legend><div class="pick-grid">
    ${options.map(([id, choice]) => `<label class="pick-option" data-value="${id}">
      <input type="radio" name="${field}" value="${id}" ${local[field] === id ? 'checked' : ''} ${id === exclude ? 'disabled' : ''}>
      <span class="pick-contents"><span class="choice-icon" aria-hidden="true">${choice.icon}</span><strong>${choice.label}</strong>${choice.detail ? `<small>${choice.detail}</small>` : ''}</span>
    </label>`).join('')}</div></fieldset>`;
}

function textField(name, label, placeholder, max, multiline = false) {
  const attrib = `id="field-${name}" name="${name}" placeholder="${placeholder}" maxlength="${max}" ${active() ? '' : 'disabled'}`;
  return `<div class="field"><label for="field-${name}">${label}</label>${multiline
    ? `<textarea rows="3" ${attrib}>${html(local[name])}</textarea>`
    : `<input type="text" ${attrib} value="${html(local[name])}">`}</div>`;
}

function blocks(field, allowed, max) {
  const values = Array.isArray(local[field]) ? local[field] : [];
  return `<div class="block-work">
    <h3>Блоки на выбор</h3>
    <div class="block-palette">${allowed.map((key) => {
      const item = choices.block[key];
      return `<button type="button" class="block block-${item.style}" data-add="${key}" data-field="${field}" ${!active() || values.length >= max ? 'disabled' : ''}>${item.icon} ${item.label} <b aria-hidden="true">+</b></button>`;
    }).join('')}</div>
    <h3>${field === 'diagram' ? 'Твоя схема' : 'Действия внутри цикла'}</h3>
    <ol class="script-stack" aria-label="Твоя последовательность">
    ${values.length ? values.map((key, index) => {
      const item = choices.block[key];
      if (!item) return '';
      const loopIndex = values.indexOf('repeat');
      const endIndex = values.lastIndexOf('end');
      const nested = field === 'diagram' && loopIndex >= 0 && index > loopIndex && (endIndex < 0 || index < endIndex);
      return `<li class="${nested ? 'script-nested' : ''}"><span class="block block-${item.style}">${item.icon} ${item.label}</span>
        <span class="script-controls"><button type="button" aria-label="Поднять блок: ${item.label}" data-shift="-1" data-index="${index}" data-field="${field}" ${!active() || index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" aria-label="Опустить блок: ${item.label}" data-shift="1" data-index="${index}" data-field="${field}" ${!active() || index === values.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" aria-label="Убрать блок: ${item.label}" data-remove data-index="${index}" data-field="${field}" ${active() ? '' : 'disabled'}>×</button></span></li>`;
    }).join('') : '<li class="empty-stack">Нажми на блок выше, чтобы добавить его сюда.</li>'}
    </ol></div>`;
}

function preview() {
  return `<section class="preview-card" aria-labelledby="preview-title">
    <div class="preview-head"><h2 id="preview-title">Экран игры</h2><span>ПРЕДПРОСМОТР</span></div>
    <div class="game-scene" id="game-scene" data-scene="${html(local.background1 || 'empty')}">
      <span class="scene-deco" aria-hidden="true">✧ &nbsp; · · &nbsp; ✦</span>
      <span class="scene-name" id="scene-name">${choices.background[local.background1]?.label || 'Выбери фон'}</span>
      <span class="sprite main-sprite" id="main-sprite" role="img" aria-label="Главный герой">${choices.hero[local.hero]?.icon || '✦'}</span>
      <span class="sprite partner-sprite" id="partner-sprite" role="img" aria-label="Второй герой">${choices.hero[local.partner]?.icon || ''}</span>
      <span class="speech" id="game-speech" hidden></span>
    </div>
    <button type="button" class="outline run-button" data-action="play">▶ Запустить игру</button>
    <div class="preview-status" id="play-status" aria-live="polite"></div>
  </section>`;
}

function finalSummary() {
  const score = student.scores?.reduce((sum, item) => sum + item, 0);
  if (score !== undefined && student.status === 'graded') {
    return `<div class="result-card"><strong>${score} из ${maxScore} баллов</strong>${student.feedback ? `<p>${html(student.feedback)}</p>` : ''}</div>`;
  }
  if (student.status === 'submitted') return '<div class="result-card"><strong>Игра у учителя!</strong><p>Загляни сюда позже, чтобы увидеть результат.</p></div>';
  return `<div class="field-note">Можешь открыть любой шаг и поправить свою игру. Когда закончишь, отправь её учителю.</div>`;
}

function renderStep() {
  if (step === 0) {
    return `${picker('theme', 'theme', 'Выбери тему игры')}
      ${picker('hero', 'hero', 'Выбери главного героя', local.partner)}`;
  }
  if (step === 1) {
    return `<div class="scenario">По сценарию герой делает шаг и меняет костюм. Он выполняет эту пару действий три раза.</div>
      ${textField('words', 'Опиши действия героя своими словами', 'Что он делает? Сколько раз?', 500, true)}
      ${blocks('diagram', ['start', 'repeat', 'step', 'costume', 'end', 'say'], 7)}`;
  }
  if (step === 2) {
    const story = choices.theme[local.theme];
    return `${story ? `<div class="scenario">${story.icon} ${story.detail} Можно выбрать любые места для своей истории.</div>` : ''}
      ${picker('background', 'background1', 'Фон в начале игры', local.background2)}
      ${picker('background', 'background2', 'Фон после цикла', local.background1)}`;
  }
  if (step === 3) {
    return `<div class="scenario">Собери команды по сценарию из плана и запусти игру, чтобы увидеть, как работает цикл.</div>
      <fieldset ${active() ? '' : 'disabled'} class="pick-group"><legend>Сколько раз повторить действия?</legend><div class="number-choices">
      ${[1, 2, 3, 4, 5].map((count) => `<label><input type="radio" name="count" value="${count}" ${count === local.count ? 'checked' : ''}><span>${count}</span></label>`).join('')}
      </div></fieldset>${blocks('actions', ['step', 'costume', 'say'], 4)}`;
  }
  if (step === 4) {
    return `${picker('hero', 'partner', 'Выбери второго героя', local.hero)}
      ${picker('cue', 'cue', 'Как начинается встреча?')}
      ${textField('dialogue', 'Что скажет второй герой?', 'Напиши его реплику', 100)}`;
  }
  return `${finalSummary()}${textField('title', 'Название твоей игры', 'Придумай название', 80)}
    <button class="outline" type="button" data-action="download">↓ Скачать проект Scratch (.sb3)</button>
    <p class="field-note">В редакторе Scratch выбери «Файл → Загрузить с компьютера» и открой этот проект.</p>`;
}

const taskCopy = [
  ['Придумай, где начнётся приключение.', 'Выбери одну тему и одного главного героя.'],
  ['Расскажи, как будет действовать герой.', 'Напиши план, затем нажимай на блоки в том порядке, в котором герой будет их выполнять. Стрелки меняют порядок.'],
  ['У твоей игры будет два места действия.', 'Выбери один фон для старта и другой для конца цикла.'],
  ['Настрой повторение действий.', 'Выбери число повторов и добавь команды внутрь цикла.'],
  ['Добавь друга для главного героя.', 'Выбери другого персонажа, способ встречи и придумай короткую реплику.'],
  ['Твоя игра готова к показу.', 'Нажми «Запустить игру». Когда будешь готов, отправь работу.'],
];

function render(focusHeading = false) {
  animation += 1;
  landing.hidden = Boolean(student);
  workshop.hidden = !student;
  logout.hidden = !student;
  qs('#route-link').hidden = Boolean(student);
  if (!student) return;

  const item = steps[step];
  const editable = active();
  const statusLabel = ['submitted', 'graded'].includes(student.status) ? 'Отправлено учителю' : 'Черновик сохранён';
  const lockNote = !classOpen ? 'Учитель приостановил работу класса. Черновик можно посмотреть.' : '';
  workshop.innerHTML = `
    <div class="workshop-heading"><p class="eyebrow">МАСТЕРСКАЯ ИГР</p><div class="workshop-title-row"><h1>Твоя мастерская</h1><span class="identity">${html(student.name)} · 3 «${classLabel[student.classId] || html(student.classId)}»</span></div></div>
    <nav class="wizard-nav" aria-label="Шаги мастерской">${steps.map((level, i) => `<button type="button" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}><span>${i + 1}</span>${level.title}</button>`).join('')}</nav>
    ${lockNote ? `<p class="lock-note">${lockNote}</p>` : ''}
    <div class="workspace-layout">
      <article class="mission-card" aria-labelledby="mission-title">
        <p class="eyebrow">ШАГ ${step + 1} ИЗ ${steps.length}</p>
        <h2 id="mission-title" tabindex="-1">${item.title}</h2>
        <p class="mission-intro">${taskCopy[step][0]}</p><p class="mission-instruction">${taskCopy[step][1]}</p>
        ${renderStep()}
        <p class="notice" id="work-notice" role="status" ${notice ? '' : 'hidden'}>${html(notice)}</p>
        <div class="mission-actions">
          <button class="outline" type="button" data-step="${step - 1}" ${step === 0 ? 'disabled' : ''}>← Назад</button>
          ${step < steps.length - 1 ? `<button class="button" type="button" data-step="${step + 1}">Дальше →</button>` : `<button class="button" type="button" data-action="submit" ${editable ? '' : 'disabled'}>Отправить учителю ✓</button>`}
        </div>
        <p class="save-status" id="save-status" role="status">${html(saveMessage || (pending ? 'Сохраняем…' : statusLabel))}</p>
        <button type="button" class="outline small" data-action="retry" ${pending && saveMessage ? '' : 'hidden'}>Повторить сохранение</button>
      </article>
      ${preview()}
    </div>
    <dialog id="send-dialog" aria-labelledby="send-title"><form method="dialog"><h2 id="send-title">Отправить игру?</h2><p>После отправки учитель увидит готовую работу. Продолжить редактирование можно, если учитель вернёт её.</p><div class="mission-actions"><button class="outline" value="cancel">Продолжить работу</button><button class="button" value="send">Да, отправить</button></div></form></dialog>`;
  if (focusHeading) qs('#mission-title').focus({ preventScroll: true });
}

function showNotice(message) {
  notice = message;
  const node = qs('#work-notice');
  if (!node) return;
  node.hidden = !message;
  node.textContent = message;
}

function updateSaveStatus(message) {
  saveMessage = message;
  const node = qs('#save-status');
  if (node) node.textContent = message || (pending ? 'Сохраняем…' : 'Черновик сохранён');
  const retry = qs('[data-action="retry"]');
  if (retry) retry.hidden = !pending || !message || message === 'Сохраняем…';
}

function scheduleSave() {
  version += 1;
  pending = true;
  saveMessage = '';
  updateSaveStatus('Сохраняем…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 350);
}

function flushSave() {
  clearTimeout(saveTimer);
  if (!active() || !pending) return saveQueue;
  if (saveScheduled) {
    return saveQueue.then((ok) => ok && pending ? flushSave() : ok);
  }
  saveScheduled = true;
  saveQueue = saveQueue.then(async () => {
    try {
      if (!active() || !pending) return !pending;
      const savedVersion = version;
      const result = await api('student/work', 'PATCH', { data: local, step, revision: student.revision });
      student = result.student;
      classOpen = result.classOpen;
      if (savedVersion === version) pending = false;
      updateSaveStatus(pending ? 'Сохраняем…' : '');
      return true;
    } catch (error) {
      if (error.result?.student && error.result.classOpen === false) {
        classOpen = false;
        updateSaveStatus('Класс приостановлен. Последние изменения сохранятся после открытия, если оставить эту страницу.');
        render();
      } else if (error.result?.student && error.status === 409) {
        setSession(error.result);
        showNotice('Открыта более новая версия работы. Проверь сохранённые ответы.');
        render();
      } else {
        updateSaveStatus('Черновик пока не сохранён. Проверь подключение и попробуй ещё раз.');
      }
      return false;
    } finally {
      saveScheduled = false;
    }
  });
  return saveQueue;
}

function updateField(field, value, redraw = true) {
  if (!active()) return;
  local[field] = value;
  scheduleSave();
  if (redraw) render();
}

async function play() {
  const id = ++animation;
  const scene = qs('#game-scene');
  const hero = qs('#main-sprite');
  const friend = qs('#partner-sprite');
  const bubble = qs('#game-speech');
  const status = qs('#play-status');
  if (!local.hero) {
    status.textContent = 'Сначала выбери главного героя на первом шаге.';
    return;
  }
  const cue = local.cue;
  const actions = Array.isArray(local.actions) ? [...local.actions] : [];
  const count = Math.min(5, Number(local.count) || 0);
  const totalMoves = count * actions.filter((item) => item === 'step').length;
  const shortDelay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 360;
  let moved = 0;
  let costume = false;
  const wait = (multiple = 1) => new Promise((resolve) => setTimeout(resolve, shortDelay * multiple));
  const background = (value) => {
    scene.dataset.scene = value || 'empty';
    qs('#scene-name').textContent = choices.background[value]?.label || 'Выбери фон';
  };
  hero.style.left = '15%';
  hero.classList.remove('changed');
  friend.classList.remove('reacting');
  bubble.hidden = true;
  background(local.background1);
  status.textContent = 'Старт!';
  await wait();
  for (let round = 0; round < count && actions.length; round += 1) {
    for (const action of actions) {
      if (animation !== id) return;
      status.textContent = `Повтор ${round + 1} из ${count} · ${choices.block[action]?.label || ''}`;
      if (action === 'step') {
        moved += 1;
        hero.style.left = `${15 + moved * Math.min(9, 45 / totalMoves)}%`;
      }
      if (action === 'costume') {
        costume = !costume;
        hero.classList.toggle('changed', costume);
      }
      if (action === 'say') {
        bubble.textContent = 'Привет!';
        bubble.hidden = false;
      }
      await wait();
      bubble.hidden = true;
    }
  }
  if (animation !== id) return;
  if (local.background2) background(local.background2);
  if (cue && local.partner) {
    if (cue === 'touch') {
      hero.style.left = '78%';
      await wait(1.4);
      if (animation !== id) return;
    }
    friend.classList.add('reacting');
    if (local.dialogue?.trim()) {
      bubble.textContent = local.dialogue.trim();
      bubble.hidden = false;
    }
    status.textContent = cue === 'touch' ? 'Герои встретились!' : 'Второй герой получил сигнал!';
  } else {
    status.textContent = 'Игра завершилась.';
  }
}

async function submit() {
  if (!active() || actionBusy) return;
  actionBusy = true;
  const dialog = qs('#send-dialog');
  try {
    const confirm = new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'send'), { once: true });
    });
    dialog.returnValue = '';
    dialog.showModal();
    if (!(await confirm) || !(await flushSave())) return;
    const result = await api('student/submit', 'POST', { revision: student.revision });
    setSession(result);
    showNotice('');
    render(true);
  } catch (error) {
    if (error.result?.student) setSession(error.result);
    showNotice(error.message);
    render();
  } finally {
    actionBusy = false;
  }
}

function moveTo(next) {
  if (actionBusy || next < 0 || next >= steps.length || next === step) return;
  step = next;
  showNotice('');
  if (active()) {
    scheduleSave();
    void flushSave();
  }
  render(true);
  if (window.scrollY > 110) qs('.wizard-nav').scrollIntoView({ block: 'start', behavior: 'instant' });
}

workshop.addEventListener('input', (event) => {
  const input = event.target;
  if (input.matches('textarea, input[type="text"]')) updateField(input.name, input.value, false);
});

workshop.addEventListener('change', (event) => {
  const input = event.target;
  if (!input.matches('input[type="radio"]')) return;
  updateField(input.name, input.name === 'count' ? Number(input.value) : input.value);
  qs(`input[name="${input.name}"][value="${input.value}"]`)?.focus({ preventScroll: true });
});

workshop.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  const { step: target, action, field, add, shift, index } = button.dataset;
  if (target !== undefined) return moveTo(Number(target));
  if (action === 'play') return play();
  if (action === 'submit') return submit();
  if (action === 'retry') return flushSave();
  if (action === 'download') {
    try {
      const { downloadScratch } = await import('./scratch.js');
      await downloadScratch({ ...local, title: local.title?.trim() || 'Моя игра' });
      showNotice('Проект Scratch скачан.');
    } catch (error) {
      showNotice(error.message || 'Не удалось скачать проект.');
    }
    return;
  }
  if (field) {
    const list = [...(local[field] || [])];
    const i = Number(index);
    if (add) list.push(add);
    if (button.hasAttribute('data-remove')) list.splice(i, 1);
    if (shift) {
      const next = i + Number(shift);
      [list[i], list[next]] = [list[next], list[i]];
    }
    updateField(field, list);
    if (add) {
      const buttons = [...workshop.querySelectorAll('[data-add]')];
      (buttons.find((item) => item.dataset.add === add && !item.disabled) || qs('.script-controls button:not(:disabled)'))?.focus({ preventScroll: true });
    } else {
      const nextIndex = Math.min(list.length - 1, shift ? i + Number(shift) : i);
      const controls = [...workshop.querySelectorAll(`[data-index="${nextIndex}"]:not(:disabled)`)];
      (controls.find((item) => shift ? item.dataset.shift === shift : item.hasAttribute('data-remove')) || controls[0] || qs('[data-add]:not(:disabled)'))?.focus({ preventScroll: true });
    }
  }
});

joinForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorNode = qs('#join-error');
  const button = joinForm.querySelector('button');
  errorNode.hidden = true;
  button.disabled = true;
  try {
    const result = await api('student/login', 'POST', { code: qs('#join-code').value.trim() });
    setSession(result);
    notice = '';
    joinForm.reset();
    render(true);
    window.scrollTo(0, 0);
  } catch (error) {
    errorNode.textContent = error.message || 'Проверь код и попробуй ещё раз.';
    errorNode.hidden = false;
  } finally {
    button.disabled = false;
  }
});

logout.addEventListener('click', async () => {
  try {
    if (pending && !(await flushSave()) && !window.confirm('Черновик не сохранился. Всё равно выйти?')) return;
    await api('logout', 'POST');
    student = undefined;
    local = {};
    render();
    qs('#join-code').focus();
  } catch (error) {
    showNotice(error.message);
  }
});

window.addEventListener('beforeunload', (event) => {
  if (pending && student) event.preventDefault();
});

setInterval(async () => {
  if (!student || saveScheduled || actionBusy || syncing || (pending && classOpen) || document.hidden) return;
  syncing = true;
  const currentId = student.id;
  try {
    const result = await api('student/work');
    if (student?.id !== currentId || saveScheduled || actionBusy || (pending && classOpen)) return;
    if (result.student.revision !== student.revision || result.classOpen !== classOpen) {
      const wasClosed = !classOpen;
      if (!pending || result.student.revision !== student.revision) {
        const inspectedStep = step;
        setSession(result);
        if (['submitted', 'graded'].includes(student.status)) step = inspectedStep;
      } else {
        classOpen = result.classOpen;
      }
      if (wasClosed && active() && pending) void flushSave();
      render();
    }
  } catch (error) {
    if (error.status === 401) showNotice('Сеанс завершён. Войди с кодом ещё раз.');
  } finally {
    syncing = false;
  }
}, 4000);

qs('#route-grid').innerHTML = steps.map((item, index) => `<article class="route-card">
  <div class="route-card-top"><span class="route-icon block-${palette[index]}" aria-hidden="true">${item.icon}</span><span class="route-number">${String(index + 1).padStart(2, '0')}</span></div>
  <h3>${item.title}</h3><p>${item.summary}</p>
</article>`).join('');

api('session').then((result) => {
  if (result.role === 'student' && !student) {
    setSession(result);
    render();
  }
}).catch(() => {});

