const encoder = new TextEncoder();
const moveDistance = 44;

const scenery = {
  meadow: {name: "Поляна", colors: ["#a4e8ed", "#d4f4de", "#69b974", "#207c53"]},
  forest: {name: "Лес", colors: ["#c1ecdb", "#f2edb6", "#548850", "#245743"]},
  stars: {name: "Звёзды", colors: ["#13133c", "#352965", "#584528", "#d1956f"]},
  moon: {name: "Луна", colors: ["#172440", "#536983", "#9486be", "#62597f"]},
  stage: {name: "Театр", colors: ["#743459", "#da766d", "#704056", "#dca98a"]},
  gallery: {name: "Галерея", colors: ["#eed6b6", "#fff1cd", "#d89d75", "#ab705a"]},
};

const characters = {
  cat: {name: "Кот", coat: "#f5a446", light: "#fff0c6"},
  fox: {name: "Лиса", coat: "#f27a41", light: "#fff0d5"},
  robot: {name: "Робот", coat: "#63c5dd", light: "#d9f8fa"},
  rabbit: {name: "Кролик", coat: "#c497e9", light: "#f6e2fc"},
};

function sceneSvg(id) {
  const [sky, horizon, ground, detail] = scenery[id].colors;
  const terrestrial = id === "meadow" || id === "forest";
  const space = id === "stars" || id === "moon";
  let illustration;
  if (terrestrial) {
    const trees = id === "forest"
      ? [35, 85, 160, 318, 380, 437].map((x, index) => `
        <path d="M${x} 239V${123 + (index % 3) * 14}" stroke="#554339" stroke-width="10"/>
        <path d="M${x - 29} 195L${x} ${90 + (index % 3) * 14}l29 105Z" fill="${index % 2 ? "#2d7456" : "#438f66"}"/>`).join("")
      : `<ellipse cx="376" cy="80" rx="34" ry="34" fill="#ffdb84"/>
        <path d="M32 95q10-20 31-9q14-29 41-7q30-5 36 16H32ZM210 64q13-22 32-10q12-16 29 10h-61Z" fill="#fffbee"/>`;
    const flowers = [16, 56, 109, 148, 315, 366, 404, 447].map((x, index) => {
      const y = 285 + (index % 3) * 22;
      return `<path d="M${x} ${y + 18}v-18" stroke="${detail}" stroke-width="3"/>
        <circle cx="${x}" cy="${y}" r="5" fill="${index % 2 ? "#ffdeb0" : "#ffeaf0"}"/>`;
    }).join("");
    illustration = `${trees}<path d="M0 238Q94 179 205 235T480 221V360H0Z" fill="${ground}"/>
      <path d="M0 283q116-39 235 0t245-12v89H0Z" opacity=".22" fill="${detail}"/>
      ${flowers}`;
  } else if (space) {
    const stars = Array.from({length: 32}, (_, index) => {
      const x = (index * 113 + 24) % 480;
      const y = (index * 71 + 16) % 222;
      return `<circle cx="${x}" cy="${y}" r="${index % 6 === 0 ? 2.6 : 1.3}" fill="#fff1c9"/>`;
    }).join("");
    illustration = `${stars}<circle cx="361" cy="86" r="45" fill="${id === "stars" ? "#e9a9cb" : "#eac699"}"/>
      <ellipse cx="361" cy="86" rx="65" ry="12" fill="none" stroke="#f2dccb" stroke-width="3" transform="rotate(-19 361 86)"/>
      <path d="M0 253q80-30 167 3t192-9q67-20 121-4v117H0Z" fill="${ground}"/>
      <ellipse cx="82" cy="295" rx="34" ry="8" fill="${detail}"/><ellipse cx="366" cy="318" rx="58" ry="13" fill="${detail}"/>`;
  } else if (id === "stage") {
    illustration = `<path d="M0 0h115q-12 136-72 230H0ZM480 0H365q12 136 72 230h43Z" fill="#903258"/>
      <path d="M18 0q10 119-9 218M49 0q3 109-15 195m398-195q-3 109 15 195m18-195q-10 119 9 218" fill="none" stroke="#b4516c" stroke-width="8"/>
      <path d="M186 36h19l111 234H64Z" fill="#ffebbf" opacity=".23"/>
      <path d="M0 246h480v114H0Z" fill="${ground}"/><ellipse cx="237" cy="273" rx="141" ry="23" fill="${detail}" opacity=".45"/>`;
  } else {
    const art = ["#e6926c", "#77aa90", "#8499c3"].map((color, index) => {
      const x = 66 + index * 130;
      return `<rect x="${x}" y="70" width="88" height="102" rx="5" fill="#ae6549"/>
        <rect x="${x + 6}" y="76" width="76" height="90" rx="2" fill="#fff9ea"/>
        <path d="M${x + 17} 147q17-64 34-26q12-32 27 24Z" fill="${color}"/>
        <circle cx="${x + 59}" cy="101" r="11" fill="#edbe70"/>`;
    }).join("");
    illustration = `${art}<path d="M0 251h480v109H0Z" fill="${ground}"/>
      <path d="M0 255h480M0 290h480M0 332h480M90 360l91-109m227 109-82-109" stroke="${detail}" stroke-width="3" opacity=".64"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">
    <defs><linearGradient id="sky" x2="0" y2="100%"><stop stop-color="${sky}"/><stop offset="1" stop-color="${horizon}"/></linearGradient></defs>
    <path d="M0 0h480v360H0Z" fill="url(#sky)"/>${illustration}
  </svg>`;
}

function characterSvg(id, active) {
  const {coat, light} = characters[id];
  const face = id === "robot"
    ? `<path d="M40 22V11" stroke="#29334c"/><circle cx="40" cy="9" r="4" fill="#fdb36c"/>
      <rect x="15" y="22" width="50" height="38" rx="11" fill="${coat}"/>
      <rect x="22" y="28" width="36" height="23" rx="7" fill="#29334c"/>`
    : `<path d="${id === "rabbit" ? "M23 32q-12-25-2-29q10-2 14 28M46 31q4-29 14-28q10 4-2 29" : "M19 38L17 14l20 14m8 0l19-14-2 24"}" fill="${coat}"/>
       <path d="M18 41q1-18 22-18t22 18q2 20-22 22-24-2-22-22Z" fill="${coat}"/>
       <path d="M24 45q8-4 16 1 8-5 16-1-2 13-16 13t-16-13Z" fill="${light}" stroke="none"/>`;
  const eyes = id === "robot" ? "#f0ffff" : "#252640";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="86" viewBox="0 0 80 86">
    <g stroke="#303149" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 ${active ? -3 : 0})">
      ${id === "cat" || id === "fox" ? `<path d="M54 67q15 ${active ? "-26" : "-15"} 20-8q-1 11-19 17Z" fill="${coat}"/>` : ""}
      <path d="M33 65L21 ${active ? 54 : 70}M47 65l12 ${active ? -12 : 5}" stroke="${coat}" stroke-width="10"/>
      <path d="M30 58q-8 16 2 20h16q10-4 2-20Z" fill="${coat}"/>
      <ellipse cx="31" cy="78" rx="9" ry="5" fill="${light}"/><ellipse cx="50" cy="78" rx="9" ry="5" fill="${light}"/>
      ${face}
      <ellipse cx="32" cy="${id === "robot" ? 37 : 40}" rx="2.3" ry="${active ? 1.3 : 3.1}" fill="${eyes}" stroke="none"/>
      <ellipse cx="48" cy="${id === "robot" ? 37 : 40}" rx="2.3" ry="${active ? 1.3 : 3.1}" fill="${eyes}" stroke="none"/>
      <path d="M36 ${id === "robot" ? 44 : 50}q4 5 8 0" fill="none" stroke="${eyes}" stroke-width="1.8"/>
    </g>
  </svg>`;
}

const md5Shifts = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const md5Constants = Array.from({length: 64}, (_, index) =>
  Math.floor(Math.abs(Math.sin(index + 1)) * 2 ** 32),
);

// Scratch references each costume and backdrop by the MD5 of its SVG bytes.
function md5(bytes) {
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  const input = new DataView(padded.buffer);
  padded.set(bytes);
  padded[bytes.length] = 128;
  input.setUint32(padded.length - 8, bytes.length * 8, true);
  input.setUint32(padded.length - 4, Math.floor(bytes.length / 2 ** 29), true);
  const hash = new Uint32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);

  for (let offset = 0; offset < padded.length; offset += 64) {
    let [a, b, c, d] = hash;
    for (let round = 0; round < 64; round++) {
      let mix;
      let word;
      if (round < 16) {
        mix = (b & c) | (~b & d);
        word = round;
      } else if (round < 32) {
        mix = (d & b) | (~d & c);
        word = (round * 5 + 1) % 16;
      } else if (round < 48) {
        mix = b ^ c ^ d;
        word = (round * 3 + 5) % 16;
      } else {
        mix = c ^ (b | ~d);
        word = (round * 7) % 16;
      }
      const sum = (a + mix + md5Constants[round] + input.getUint32(offset + word * 4, true)) >>> 0;
      const shift = md5Shifts[round];
      const rotated = (sum << shift) | (sum >>> (32 - shift));
      [a, b, c, d] = [d, (b + rotated) >>> 0, b, c];
    }
    hash[0] += a;
    hash[1] += b;
    hash[2] += c;
    hash[3] += d;
  }

  const result = new DataView(new ArrayBuffer(16));
  hash.forEach((word, index) => result.setUint32(index * 4, word, true));
  return Array.from(new Uint8Array(result.buffer), (value) => value.toString(16).padStart(2, "0")).join("");
}

function addAsset(files, source, name, centerX, centerY) {
  const bytes = encoder.encode(source);
  const assetId = md5(bytes);
  const md5ext = `${assetId}.svg`;
  files.set(md5ext, bytes);
  return {
    name, assetId, md5ext, dataFormat: "svg", bitmapResolution: 1,
    rotationCenterX: centerX, rotationCenterY: centerY,
  };
}

const numberInput = (number, type = 4) => [1, [type, number]];
const textInput = (value) => [1, [10, value]];

function buildBlocks(prefix) {
  let sequence = 0;
  const blocks = {};

  function add(opcode, inputs = {}, fields = {}, shadow = false) {
    const id = `${prefix}-${++sequence}`;
    blocks[id] = {opcode, next: null, parent: null, inputs, fields, shadow, topLevel: false};
    return id;
  }

  function attach(owner, input, child, type) {
    blocks[owner].inputs[input] = [type, child];
    blocks[child].parent = owner;
  }

  function menu(opcode, input, menuOpcode, field, name) {
    const id = add(opcode);
    attach(id, input, add(menuOpcode, {}, {[field]: [name, null]}, true), 1);
    return id;
  }

  function chain(items, parent = null) {
    const [first, ...rest] = items;
    if (!first) return null;
    blocks[first].parent = parent;
    let previous = first;
    for (const id of rest) {
      blocks[previous].next = id;
      blocks[id].parent = previous;
      previous = id;
    }
    return first;
  }

  function stack(items, x = 48, y = 48) {
    const first = chain(items);
    Object.assign(blocks[first], {topLevel: true, x, y});
    return first;
  }

  function repeat(count, items) {
    const id = add("control_repeat", {TIMES: numberInput(count, 6)});
    const first = chain(items, id);
    if (first) attach(id, "SUBSTACK", first, 2);
    return id;
  }

  return {blocks, add, attach, menu, stack, repeat};
}

function makeTarget(name, costumes, blocks) {
  return {
    name, variables: {}, lists: {}, broadcasts: {}, blocks, comments: {},
    currentCostume: 0, costumes, sounds: [], volume: 100,
  };
}

function spriteTarget(id, files, layerOrder, x, blocks) {
  const {name} = characters[id];
  const costumes = [
    addAsset(files, characterSvg(id, false), "Спокойный", 40, 44),
    addAsset(files, characterSvg(id, true), "Весёлый", 40, 44),
  ];
  return {
    ...makeTarget(name, costumes, blocks),
    isStage: false, layerOrder, visible: true, x, y: -52, size: 100,
    direction: 90, draggable: false, rotationStyle: "left-right",
  };
}

function validateProjectChoices(data) {
  if (!data || !Object.hasOwn(characters, data.hero) || !Object.hasOwn(characters, data.partner)
    || data.hero === data.partner || !Object.hasOwn(scenery, data.background1)
    || !Object.hasOwn(scenery, data.background2) || data.background1 === data.background2) {
    throw new Error("Выбери двух разных персонажей и два разных фона.");
  }
  if (!Number.isInteger(data.count) || data.count < 1 || data.count > 10
    || !Array.isArray(data.actions) || data.actions.length === 0 || data.actions.length > 12
    || data.actions.some((action) => !["step", "costume", "say"].includes(action))) {
    throw new Error("Выбери число повторов и добавь команды в цикл.");
  }
  if (data.cue !== "message" && data.cue !== "touch") {
    throw new Error("Выбери, как друг поймёт, что пора ответить.");
  }
}

export function createScratchProject(data) {
  validateProjectChoices(data);
  const files = new Map();
  const [first, second] = [data.background1, data.background2].map((id) =>
    addAsset(files, sceneSvg(id), scenery[id].name, 240, 180),
  );
  const moveCommands = data.actions.filter((action) => action === "step").length * data.count;
  const movement = moveCommands ? Math.min(moveDistance, Math.floor(216 / moveCommands)) : moveDistance;
  const heroX = -168;
  const friendX = 134;
  const friendY = -52;
  const messageId = "game-meeting";
  const messageName = "Встреча";
  const stage = buildBlocks("stage");
  const hero = buildBlocks("hero");
  const friend = buildBlocks("friend");

  function switchBackdrop(target, name) {
    return target.menu("looks_switchbackdropto", "BACKDROP", "looks_backdrops", "BACKDROP", name);
  }

  function reset(target, x) {
    return [
      target.add("event_whenflagclicked"),
      target.add("motion_gotoxy", {X: numberInput(x), Y: numberInput(friendY)}),
      target.menu("looks_switchcostumeto", "COSTUME", "looks_costume", "COSTUME", "Спокойный"),
      target.add("looks_show"),
    ];
  }

  stage.stack([stage.add("event_whenflagclicked"), switchBackdrop(stage, first.name)]);

  const body = data.actions.map((action) => {
    if (action === "step") return hero.add("motion_changexby", {DX: numberInput(movement)});
    if (action === "costume") return hero.add("looks_nextcostume");
    return hero.add("looks_sayforsecs", {MESSAGE: textInput("Привет!"), SECS: numberInput(0.4, 5)});
  });
  body.push(hero.add("control_wait", {DURATION: numberInput(0.4, 5)}));
  const heroStack = [
    ...reset(hero, heroX),
    hero.add("control_wait", {DURATION: numberInput(0.25, 5)}),
    hero.repeat(data.count, body),
    switchBackdrop(hero, second.name),
  ];
  if (data.cue === "message") {
    heroStack.push(hero.add("event_broadcast", {BROADCAST_INPUT: [1, [11, messageName, messageId]]}));
  } else {
    heroStack.push(hero.add("motion_glidesecstoxy", {
      SECS: numberInput(0.5, 5), X: numberInput(friendX - 20), Y: numberInput(friendY),
    }));
  }
  const heroHat = hero.stack(heroStack);

  friend.stack(reset(friend, friendX));
  let interaction;
  if (data.cue === "message") {
    interaction = [friend.add("event_whenbroadcastreceived", {}, {BROADCAST_OPTION: [messageName, messageId]})];
  } else {
    const waitForTouch = friend.add("control_wait_until");
    const touching = friend.menu("sensing_touchingobject", "TOUCHINGOBJECTMENU",
      "sensing_touchingobjectmenu", "TOUCHINGOBJECTMENU", characters[data.hero].name);
    friend.attach(waitForTouch, "CONDITION", touching, 2);
    interaction = [friend.add("event_whenbackdropswitchesto", {}, {BACKDROP: [second.name, null]}), waitForTouch];
  }
  const dialogue = typeof data.dialogue === "string" ? data.dialogue.trim().slice(0, 160) : "";
  friend.stack([
    ...interaction,
    friend.add("motion_changeyby", {DY: numberInput(22)}),
    friend.add("looks_nextcostume"),
    friend.add("looks_sayforsecs", {MESSAGE: textInput(dialogue), SECS: numberInput(2, 5)}),
    friend.add("motion_changeyby", {DY: numberInput(-22)}),
  ], 330);

  const stageTarget = {
    ...makeTarget("Stage", [first, second], stage.blocks),
    isStage: true, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: "on", textToSpeechLanguage: null,
  };
  if (data.cue === "message") stageTarget.broadcasts[messageId] = messageName;
  const heroTarget = spriteTarget(data.hero, files, 1, heroX, hero.blocks);
  const words = typeof data.words === "string" ? data.words.trim().slice(0, 500) : "";
  if (words) {
    heroTarget.comments["plan-words"] = {
      blockId: heroHat, x: 320, y: 64, width: 220, height: 112, minimized: false, text: words,
    };
    heroTarget.blocks[heroHat].comment = "plan-words";
  }

  const project = {
    targets: [stageTarget, heroTarget, spriteTarget(data.partner, files, 2, friendX, friend.blocks)],
    monitors: [], extensions: [],
    meta: {semver: "3.0.0", vm: "0.2.0", agent: "Моя игра"},
  };
  return {project, files};
}

const crcTable = Array.from({length: 256}, (_, index) => {
  let remainder = index;
  for (let bit = 0; bit < 8; bit++) {
    remainder = (remainder >>> 1) ^ (remainder & 1 ? 0xedb88320 : 0);
  }
  return remainder;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

function zip(files) {
  const entries = Array.from(files, ([name, bytes]) => ({
    name: encoder.encode(name), bytes, crc: crc32(bytes),
  }));
  const dataSize = entries.reduce((length, entry) => length + 30 + entry.name.length + entry.bytes.length, 0);
  const directorySize = entries.reduce((length, entry) => length + 46 + entry.name.length, 0);
  const bytes = new Uint8Array(dataSize + directorySize + 22);
  const view = new DataView(bytes.buffer);
  let local = 0;
  let directory = dataSize;

  for (const entry of entries) {
    // Stored entries are UTF-8 and have a fixed DOS date of 1980-01-01.
    view.setUint32(local, 0x04034b50, true);
    view.setUint16(local + 4, 20, true);
    view.setUint16(local + 6, 0x0800, true);
    view.setUint16(local + 12, 0x21, true);
    view.setUint32(local + 14, entry.crc, true);
    view.setUint32(local + 18, entry.bytes.length, true);
    view.setUint32(local + 22, entry.bytes.length, true);
    view.setUint16(local + 26, entry.name.length, true);
    bytes.set(entry.name, local + 30);
    bytes.set(entry.bytes, local + 30 + entry.name.length);

    view.setUint32(directory, 0x02014b50, true);
    view.setUint16(directory + 4, 20, true);
    view.setUint16(directory + 6, 20, true);
    view.setUint16(directory + 8, 0x0800, true);
    view.setUint16(directory + 14, 0x21, true);
    view.setUint32(directory + 16, entry.crc, true);
    view.setUint32(directory + 20, entry.bytes.length, true);
    view.setUint32(directory + 24, entry.bytes.length, true);
    view.setUint16(directory + 28, entry.name.length, true);
    view.setUint32(directory + 42, local, true);
    bytes.set(entry.name, directory + 46);
    local += 30 + entry.name.length + entry.bytes.length;
    directory += 46 + entry.name.length;
  }

  view.setUint32(directory, 0x06054b50, true);
  view.setUint16(directory + 8, entries.length, true);
  view.setUint16(directory + 10, entries.length, true);
  view.setUint32(directory + 12, directorySize, true);
  view.setUint32(directory + 16, dataSize, true);
  return bytes;
}

export function createScratchArchive(data) {
  const {project, files} = createScratchProject(data);
  return zip(new Map([["project.json", encoder.encode(JSON.stringify(project))], ...files]));
}

export function downloadScratch(data) {
  const name = (typeof data.title === "string" ? data.title : "")
    .replace(/[<>:"/\\|?*]/g, "").trim().slice(0, 90) || "Моя игра";
  const blob = new Blob([createScratchArchive(data)], {type: "application/x.scratch.sb3"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.sb3`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
