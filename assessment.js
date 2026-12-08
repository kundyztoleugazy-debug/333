export const steps = [
  { title: 'Идея игры', icon: '✦', summary: 'Выбери свой мир' },
  { title: 'План игры', icon: '🧩', summary: 'Собери схему' },
  { title: 'Сцена', icon: '🏞️', summary: 'Подбери два фона' },
  { title: 'Цикл', icon: '🔁', summary: 'Оживи героя' },
  { title: 'Встреча героев', icon: '💬', summary: 'Подружи персонажей' },
  { title: 'Моя игра', icon: '🏁', summary: 'Запусти и отправь' },
];

export const choices = {
  theme: {
    garden: { label: 'Лес добрых дел', icon: '🌿', detail: 'Помоги другу найти дорогу.' },
    space: { label: 'Космическая миссия', icon: '🚀', detail: 'Передай сигнал на другой планете.' },
    stage: { label: 'Сцена искусств', icon: '🎨', detail: 'Пригласи друга на выступление.' },
  },
  hero: {
    cat: { label: 'Кот', icon: '🐱' },
    fox: { label: 'Лиса', icon: '🦊' },
    robot: { label: 'Робот', icon: '🤖' },
    rabbit: { label: 'Кролик', icon: '🐰' },
  },
  background: {
    meadow: { label: 'Поляна', icon: '🌼' },
    forest: { label: 'Лес', icon: '🌲' },
    stars: { label: 'Звёзды', icon: '✨' },
    moon: { label: 'Луна', icon: '🌙' },
    stage: { label: 'Театр', icon: '🎭' },
    gallery: { label: 'Галерея', icon: '🖼️' },
  },
  block: {
    start: { label: 'Старт', icon: '▶', style: 'event' },
    repeat: { label: 'Повторить 3 раза', icon: '↻', style: 'loop' },
    step: { label: 'Сделать шаг', icon: '➜', style: 'motion' },
    costume: { label: 'Сменить костюм', icon: '✦', style: 'looks' },
    end: { label: 'Конец', icon: '■', style: 'event' },
    say: { label: 'Сказать «Привет!»', icon: '●', style: 'looks' },
  },
  cue: {
    message: { label: 'По сигналу', icon: '📨', detail: 'Герой отправляет сигнал. Друг отвечает, когда получает его.' },
    touch: { label: 'При касании', icon: '🤝', detail: 'Герой подходит к другу. Друг отвечает, когда они встречаются.' },
  },
};

export const criteria = [
  { key: 'words', title: 'Алгоритм словами', goal: '3.4.1.1', descriptors: ['Своими словами называет два действия героя в верном порядке.', 'Указывает, что оба действия повторяются три раза.'] },
  { key: 'diagram', title: 'Графическая схема', goal: '3.4.1.1', descriptors: ['Размещает «Старт», «Повторить 3 раза» и «Конец» в правильном порядке.', 'Помещает шаг и смену костюма внутрь цикла в правильном порядке.'] },
  { key: 'repeat', title: 'Цикл по сценарию', goal: '3.4.2.1', descriptors: ['Настраивает три повторения.', 'Помещает шаг первым действием повторения.'] },
  { key: 'backgrounds', title: 'Фоны сцены', goal: '3.2.4.1', descriptors: ['Выбирает начальный фон.', 'Задаёт другой фон, который включается после цикла.'] },
  { key: 'characters', title: 'Персонажи', goal: '3.4.2.2', descriptors: ['Выбирает главного героя.', 'Добавляет второго, отличающегося от первого, героя.'] },
  { key: 'interaction', title: 'Взаимодействие', goal: '3.4.2.2', descriptors: ['Выбирает способ, по которому второй герой начинает действие.', 'Задаёт реплику второго героя после сигнала или касания.'] },
  { key: 'costumes', title: 'Смена костюма', goal: '3.4.2.1 · 3.4.2.2', descriptors: ['Добавляет смену костюма в тело цикла.', 'Ставит смену костюма сразу после шага.'] },
];

export const maxScore = criteria.reduce((total, item) => total + item.descriptors.length, 0);

export function suggestScores(data = {}) {
  const diagram = Array.isArray(data.diagram) ? data.diagram : [];
  const actions = Array.isArray(data.actions) ? data.actions : [];
  const repeat = diagram.indexOf('repeat');
  const end = diagram.lastIndexOf('end');
  const body = repeat < 0 || end <= repeat ? [] : diagram.slice(repeat + 1, end);
  const firstBackground = Object.hasOwn(choices.background, data.background1);
  const nextBackground = Object.hasOwn(choices.background, data.background2);
  const firstHero = Object.hasOwn(choices.hero, data.hero);
  const secondHero = Object.hasOwn(choices.hero, data.partner);
  const hasCue = Object.hasOwn(choices.cue, data.cue);
  return [
    null,
    Number(diagram[0] === 'start' && repeat === 1 && end === diagram.length - 1 && end > repeat)
      + Number(body.length === 2 && body[0] === 'step' && body[1] === 'costume'),
    Number(data.count === 3) + Number(actions[0] === 'step'),
    Number(firstBackground) + Number(nextBackground && data.background1 !== data.background2 && firstBackground),
    Number(firstHero) + Number(firstHero && secondHero && data.hero !== data.partner),
    Number(hasCue) + Number(hasCue && firstHero && secondHero && data.hero !== data.partner && Boolean(data.dialogue?.trim?.())),
    Number(actions.includes('costume')) + Number(actions.some((action, i) => action === 'costume' && actions[i - 1] === 'step')),
  ];
}
