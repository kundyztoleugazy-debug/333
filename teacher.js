import { choices, criteria, maxScore, steps, suggestScores } from './assessment.js';
import { downloadScratch } from './scratch.js';

const byId = id => document.getElementById(id);
const overview = { classes: [], students: [] };
const statusLabels = {
  'not-started': 'Не начал',
  'in-progress': 'В работе',
  submitted: 'Сдал',
  graded: 'Проверен',
};
const activityLabels = {
  started: 'Вход в мастерскую',
  stage: 'Перешёл к этапу',
  submitted: 'Отправил работу',
  reopened: 'Возврат на доработку',
  graded: 'Оценка сохранена',
};

const classTabs = byId('class-tabs');
const addForm = byId('add-form');
const gradeForm = byId('grade-form');
const rosterBody = byId('roster-body');
const loginForm = byId('login-form');
const classToggle = byId('class-toggle');
const readyToGrade = new Set(['submitted', 'graded']);
const clockFormat = new Intl.DateTimeFormat('ru-KZ', { hour: '2-digit', minute: '2-digit' });
const dateTimeFormat = new Intl.DateTimeFormat('ru-KZ', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
});

let selectedClass = 'А';
let selectedId = null;
let pollTimer;
let noticeTimer;
let dashboardActive = false;
let refreshVersion = 0;
let pendingAction = false;
let rosterSignature = '';
let detailSignature = '';
let gradeSignature = '';
let gradeDirty = false;
let activity = null;
let activitySignature = '';

function element(tag, value, className) {
  const result = document.createElement(tag);
  if (value != null) result.textContent = value;
  if (className) result.className = className;
  return result;
}

function setText(id, value) {
  const target = byId(id);
  const text = String(value);
  if (target.textContent !== text) target.textContent = text;
}

function feedback(id, value) {
  setText(id, value);
  byId(id).hidden = !value;
}

function announce(message) {
  clearTimeout(noticeTimer);
  feedback('dashboard-notice', message);
  if (message) noticeTimer = setTimeout(() => feedback('dashboard-notice', ''), 4500);
}

function presentStatus(target, status, text) {
  target.dataset.status = status;
  target.textContent = text;
}

function sync(connected, text) {
  byId('sync-status').dataset.state = connected ? 'live' : 'offline';
  setText('sync-status', text);
}

async function api(path, method = 'GET', data) {
  const response = await fetch(path, {
    method,
    cache: 'no-store',
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'Не удалось выполнить запрос.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function currentClass() {
  return overview.classes.find(entry => entry.id === selectedClass);
}

function currentStudent() {
  return overview.students.find(student => student.id === selectedId && student.classId === selectedClass);
}

function currentStep(student) {
  if (student.status === 'not-started') return '—';
  return steps[student.step]?.title ?? 'Моя игра';
}

function timeLabel(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '—';
  const sameDay = date.toDateString() === new Date().toDateString();
  return (sameDay ? clockFormat : dateTimeFormat).format(date);
}

function renderRoster(students) {
  byId('roster-wrap').hidden = !students.length;
  byId('no-students').hidden = Boolean(students.length);
  const signature = JSON.stringify([selectedId, students.map(student => [
    student.id, student.name, student.status, student.step, student.updatedAt,
  ])]);
  if (signature === rosterSignature) return;
  rosterSignature = signature;
  const focusedId = document.activeElement?.dataset.studentId;
  const sorted = [...students].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
  const rows = sorted.map(student => {
    const row = element('tr');
    const name = element('td');
    const button = element('button', student.name);
    button.type = 'button';
    button.dataset.studentId = student.id;
    row.dataset.selected = String(student.id === selectedId);
    if (student.id === selectedId) button.setAttribute('aria-current', 'true');
    const badge = element('span', null, 'teacher-badge');
    presentStatus(badge, student.status, statusLabels[student.status]);
    name.append(button, badge);
    const lastActivity = student.status === 'not-started' ? null : student.updatedAt;
    row.append(name, element('td', currentStep(student)), element('td', timeLabel(lastActivity)));
    return row;
  });
  rosterBody.replaceChildren(...rows);
  if (focusedId) {
    [...rosterBody.querySelectorAll('button')].find(button => button.dataset.studentId === focusedId)?.focus();
  }
}

function renderOverview() {
  const students = overview.students.filter(student => student.classId === selectedClass);
  const group = currentClass();
  classToggle.disabled = !group || pendingAction;
  setText('class-toggle', group?.open ? 'Закрыть доступ' : 'Открыть доступ');
  presentStatus(
    byId('class-access-text'),
    group?.open ? 'open' : 'closed',
    group ? (group.open ? 'Доступ открыт' : 'Доступ закрыт') : 'Ожидаем данные',
  );
  for (const tab of classTabs.querySelectorAll('button')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.class === selectedClass));
  }

  setText('metric-total', students.length);
  setText('metric-active', students.filter(student => student.status === 'in-progress').length);
  setText('metric-submitted', students.filter(student => readyToGrade.has(student.status)).length);
  setText('metric-graded', students.filter(student => student.status === 'graded').length);
  renderRoster(students);
  renderStudent();
}

function choiceLabel(dictionary, id) {
  if (!id || !Object.hasOwn(dictionary ?? {}, id)) return '';
  return dictionary[id].label;
}

function blockSequence(blocks) {
  return Array.isArray(blocks)
    ? blocks.map(block => choiceLabel(choices.block, block)).filter(Boolean).join(' → ')
    : '';
}

function renderEvidence(data) {
  const evidence = byId('draft-evidence');
  const fields = [
    ['Название', data.title],
    ['Тема', choiceLabel(choices.theme, data.theme)],
    ['Главный герой', choiceLabel(choices.hero, data.hero)],
    ['Второй персонаж', choiceLabel(choices.hero, data.partner)],
    ['Начальный фон', choiceLabel(choices.background, data.background1)],
    ['Следующий фон', choiceLabel(choices.background, data.background2)],
    ['Алгоритм словами', data.words],
    ['Схема алгоритма', blockSequence(data.diagram)],
    ['Число повторов', data.count],
    ['Команды в цикле', blockSequence(data.actions)],
    ['Событие', choiceLabel(choices.cue, data.cue)],
    ['Реплика', data.dialogue],
  ].filter(([, value]) => value != null && String(value).trim() !== '');

  if (!fields.length) {
    evidence.replaceChildren(element('p', 'Ученик пока не сохранил ответы.', 'teacher-message'));
    return;
  }

  const list = element('dl', null, 'teacher-evidence');
  for (const [label, value] of fields) list.append(element('dt', label), element('dd', value));
  evidence.replaceChildren(list);
}

function renderActivity(student) {
  const current = activity?.id === student.id ? activity : null;
  const entries = Array.isArray(current?.entries) ? current.entries : [];
  const signature = JSON.stringify([student.id, current]);
  if (signature === activitySignature) return;
  activitySignature = signature;
  const list = byId('activity-list');
  const items = entries.map(entry => {
    const event = activityLabels[entry.kind] || 'Обновление работы';
    const stage = entry.kind === 'stage' ? ' «' + (steps[entry.step]?.title || 'Моя игра') + '»' : '';
    return element('li', timeLabel(entry.at) + ' · ' + event + stage);
  });
  list.replaceChildren(...items);
  list.hidden = !items.length;
  const caption = current?.error ? 'Не удалось загрузить события.'
    : current ? 'Событий пока нет.' : 'Загружаем события…';
  feedback('activity-message', items.length ? '' : caption);
}

function scoreControls() {
  return Array.from(gradeForm.querySelectorAll('select'));
}

function updateTotal() {
  const controls = scoreControls();
  const total = controls.reduce((sum, select) => sum + Number(select.value), 0);
  setText('score-total', total + ' / ' + maxScore);
  byId('score-total').title = controls.some(select => select.value === '')
    ? 'Часть критериев ещё не оценена'
    : 'Сумма баллов';
}

function renderRubric(student) {
  const savedScores = student.scores;
  const scores = savedScores ?? suggestScores(student.data ?? {});
  setText('grade-information', savedScores
    ? 'Сохранённую оценку можно изменить.'
    : 'Предложенные баллы можно изменить. Описание алгоритма проверьте вручную.');
  const fields = criteria.map((criterion, index) => {
    const wrapper = element('div', null, 'teacher-rubric-row');
    const description = element('div');
    const label = element('label', criterion.title);
    const goal = element('span', criterion.goal, 'teacher-rubric-goal');
    const indicators = element('ul', null, 'teacher-rubric-descriptors');
    const select = element('select');
    const id = 'rubric-score-' + criterion.key;
    label.htmlFor = id;
    select.id = id;
    select.name = id;
    select.required = true;
    for (const descriptor of criterion.descriptors) indicators.append(element('li', descriptor));
    const options = [new Option('Выбрать', '')];
    const scoreLabels = ['0 баллов', '1 балл', '2 балла'];
    for (let points = 0; points <= criterion.descriptors.length; points += 1) {
      options.push(new Option(scoreLabels[points], String(points)));
    }
    options[0].disabled = true;
    select.append(...options);
    select.value = scores[index] == null ? '' : String(scores[index]);
    description.append(label, goal, indicators);
    wrapper.append(description, select);
    return wrapper;
  });
  byId('rubric-fields').replaceChildren(...fields);
  byId('grade-feedback').value = student.feedback ?? '';
  updateTotal();
}

function renderStudent() {
  const student = currentStudent();
  byId('select-student').hidden = Boolean(student);
  byId('student-detail').hidden = !student;
  if (!student) {
    detailSignature = '';
    gradeSignature = '';
    activitySignature = '';
    return;
  }

  setText('detail-name', student.name);
  const stageLabel = student.status === 'not-started'
    ? 'Ожидает входа'
    : 'Этап «' + currentStep(student) + '» · ' + timeLabel(student.updatedAt);
  setText('detail-stage', stageLabel);
  presentStatus(byId('detail-status'), student.status, statusLabels[student.status]);
  renderActivity(student);
  const canGrade = readyToGrade.has(student.status);
  byId('reopen').hidden = !canGrade;
  gradeForm.hidden = !canGrade;
  const data = student.data ?? {};
  const projectFields = ['hero', 'partner', 'background1', 'background2', 'count', 'actions', 'cue'];
  byId('download-project').hidden = !projectFields.every(field => Boolean(data[field]));

  const nextDetail = JSON.stringify([student.id, student.revision, student.data]);
  if (nextDetail !== detailSignature) {
    detailSignature = nextDetail;
    feedback('detail-error', '');
    renderEvidence(data);
  }

  if (!canGrade) {
    gradeSignature = '';
    gradeDirty = false;
    return;
  }

  const nextGrade = JSON.stringify([student.id, student.status, student.scores, student.feedback]);
  if (!gradeDirty && nextGrade !== gradeSignature) {
    gradeSignature = nextGrade;
    renderRubric(student);
  }
}

function chooseStudent(id) {
  if (selectedId === id) {
    byId('detail-name').focus();
    return;
  }
  if (gradeDirty &&
      !window.confirm('Перейти к другому ученику без сохранения оценки?')) return;
  selectedId = id;
  gradeDirty = false;
  renderOverview();
  byId('detail-name').focus();
  refreshOverview();
}

function setAddForm(open) {
  addForm.hidden = !open;
  byId('show-add').setAttribute('aria-expanded', String(open));
  if (open) byId('student-name').focus();
  else addForm.reset();
}

function presentCode(code, name) {
  const card = byId('code-card');
  setText('issued-code', code);
  setText('code-description', 'Передайте код только этому ученику: ' + name + '.');
  card.hidden = false;
  byId('copy-code').focus();
}

function hideCode() {
  byId('code-card').hidden = true;
  setText('issued-code', '');
  setText('code-description', '');
}

function showLogin() {
  dashboardActive = false;
  refreshVersion += 1;
  clearInterval(pollTimer);
  overview.classes = [];
  overview.students = [];
  selectedId = null;
  activity = null;
  gradeDirty = false;
  renderOverview();
  hideCode();
  byId('student-name').value = '';
  byId('grade-feedback').value = '';
  byId('rubric-fields').replaceChildren();
  byId('draft-evidence').replaceChildren();
  byId('activity-list').replaceChildren();
  setText('detail-name', '');
  setText('detail-stage', '');
  announce('');
  feedback('dashboard-error', '');
  byId('logout').hidden = true;
  byId('dashboard').hidden = true;
  byId('initial-status').hidden = true;
  byId('login-view').hidden = false;
}

function showDashboard() {
  byId('login-view').hidden = true;
  byId('initial-status').hidden = true;
  byId('dashboard').hidden = false;
  byId('logout').hidden = false;
  dashboardActive = true;
  renderOverview();
  refreshOverview();
  clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (!pendingAction && document.visibilityState === 'visible') refreshOverview();
  }, 4000);
}

async function refreshOverview() {
  if (!dashboardActive) return;
  const version = ++refreshVersion;
  const id = selectedId;
  const activityQuery = id ? api('/api/teacher/students/' + encodeURIComponent(id))
    .then(result => ({ id, entries: result.activity }))
    .catch(() => ({ id, error: true })) : Promise.resolve(null);
  try {
    const [result, history] = await Promise.all([api('/api/teacher/overview'), activityQuery]);
    if (version !== refreshVersion || !dashboardActive) return;
    overview.classes = result.classes;
    overview.students = result.students;
    activity = history;
    renderOverview();
    sync(true, 'Обновлено в ' + timeLabel(new Date()));
  } catch (error) {
    if (version !== refreshVersion || !dashboardActive) return;
    if ([401, 403].includes(error.status)) {
      showLogin();
      feedback('login-error', 'Войдите снова, чтобы продолжить работу.');
      return;
    }
    sync(false, 'Связь прервалась · повторяем запрос');
  }
}

async function runAction(button, action, successText) {
  if (pendingAction) return;
  pendingAction = true;
  refreshVersion += 1;
  button.disabled = true;
  feedback('dashboard-error', '');
  try {
    await action();
    if (successText) announce(successText);
    await refreshOverview();
  } catch (error) {
    if ([401, 403].includes(error.status)) {
      showLogin();
      feedback('login-error', 'Войдите снова, чтобы продолжить работу.');
    } else {
      feedback('dashboard-error', error.message);
    }
  } finally {
    pendingAction = false;
    button.disabled = false;
    if (dashboardActive) renderOverview();
  }
}

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  feedback('login-error', '');
  event.submitter.disabled = true;
  try {
    await api('/api/teacher/login', 'POST', { password: byId('teacher-password').value });
    loginForm.reset();
    showDashboard();
  } catch (error) {
    feedback('login-error', error.message);
    byId('teacher-password').focus();
  } finally {
    event.submitter.disabled = false;
  }
});

byId('logout').addEventListener('click', event => {
  if (gradeDirty && !window.confirm('Выйти без сохранения оценки?')) return;
  runAction(event.currentTarget, async () => {
    await api('/api/logout', 'POST');
    showLogin();
    byId('teacher-password').focus();
  });
});

classTabs.addEventListener('click', event => {
  const tab = event.target.closest('button[data-class]');
  if (!tab || selectedClass === tab.dataset.class || pendingAction) return;
  if (gradeDirty && !window.confirm('Перейти в другой класс без сохранения оценки?')) return;
  selectedClass = tab.dataset.class;
  selectedId = null;
  gradeDirty = false;
  setAddForm(false);
  hideCode();
  feedback('dashboard-error', '');
  renderOverview();
  refreshOverview();
});

classToggle.addEventListener('click', event => {
  const group = currentClass();
  if (!group) return;
  const open = !group.open;
  runAction(event.currentTarget, async () => {
    await api('/api/teacher/classes/' + encodeURIComponent(group.id), 'PATCH', { open });
  }, open ? 'Доступ к работе открыт.' : 'Доступ к работе закрыт.');
});

byId('show-add').addEventListener('click', () => setAddForm(addForm.hidden));
addForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = byId('student-name').value.trim();
  if (!name) {
    byId('student-name').focus();
    return;
  }
  if (gradeDirty && !window.confirm('Добавить ученика и перейти к нему без сохранения оценки?')) return;
  runAction(event.submitter, async () => {
    const result = await api('/api/teacher/students', 'POST', { name, classId: selectedClass });
    selectedId = result.student.id;
    gradeDirty = false;
    setAddForm(false);
    presentCode(result.code, result.student.name);
  }, 'Ученик добавлен.');
});

rosterBody.addEventListener('click', event => {
  const target = event.target.closest('button[data-student-id]');
  if (target && !pendingAction) chooseStudent(target.dataset.studentId);
});

byId('rotate-code').addEventListener('click', event => {
  const student = currentStudent();
  if (!student || !window.confirm('Выдать новый код ученику «' + student.name + '»? Старый код перестанет действовать.')) return;
  runAction(event.currentTarget, async () => {
    const result = await api('/api/teacher/students/' + encodeURIComponent(student.id), 'PATCH', { action: 'rotate-code' });
    presentCode(result.code, result.student.name);
  }, 'Новый код создан.');
});

byId('reopen').addEventListener('click', event => {
  const student = currentStudent();
  if (!student || !window.confirm('Вернуть работу на доработку? После повторной сдачи оцените её снова.')) return;
  runAction(event.currentTarget, async () => {
    await api('/api/teacher/students/' + encodeURIComponent(student.id), 'PATCH', { action: 'reopen' });
    gradeDirty = false;
  }, 'Работа возвращена на доработку.');
});

byId('download-project').addEventListener('click', () => {
  feedback('detail-error', '');
  const student = currentStudent();
  if (!student) return;
  try {
    downloadScratch(student.data);
  } catch (error) {
    feedback('detail-error', error.message);
  }
});

byId('dismiss-code').addEventListener('click', () => {
  hideCode();
  if (currentStudent()) byId('detail-name').focus();
});

byId('copy-code').addEventListener('click', async () => {
  const code = byId('issued-code');
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(code.textContent);
      announce('Код скопирован.');
      return;
    } catch {
      // Select the code when the browser blocks clipboard access.
    }
  }
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(code);
  selection.removeAllRanges();
  selection.addRange(range);
  announce('Код выделен для копирования.');
});

gradeForm.addEventListener('input', () => {
  gradeDirty = true;
  updateTotal();
});

gradeForm.addEventListener('submit', event => {
  event.preventDefault();
  const student = currentStudent();
  if (!student || !readyToGrade.has(student.status)) return;
  const scores = scoreControls().map(control => Number(control.value));
  const teacherFeedback = byId('grade-feedback').value.trim();
  runAction(event.submitter, async () => {
    const result = await api('/api/teacher/students/' + encodeURIComponent(student.id), 'PATCH', {
      action: 'grade',
      scores,
      feedback: teacherFeedback,
    });
    gradeDirty = false;
    gradeSignature = '';
    const index = overview.students.findIndex(entry => entry.id === student.id);
    if (index >= 0) overview.students[index] = result.student;
    renderOverview();
  }, 'Оценка сохранена.');
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !pendingAction) refreshOverview();
});

try {
  const session = await api('/api/session');
  if (session.role === 'teacher') showDashboard();
  else showLogin();
} catch (error) {
  showLogin();
  feedback('login-error', error.message);
}
