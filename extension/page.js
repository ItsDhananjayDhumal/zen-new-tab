"use strict";

/* ---------- settings ---------- */

// x and y are the middle of the block, in percent of the window.
const DEFAULTS = {
  clock: {
    show: true, x: 50, y: 32, font: "Segoe UI", size: 140, weight: 300, color: "#ffffff", opacity: 100,
    spacing: 0, seconds: false, shadow: 25,
  },
  search: {
    show: true, x: 50, y: 54, width: 560, height: 52, radius: 26, back: "#1b1c20", backOpacity: 55, blur: 14,
    border: 1, borderColor: "#ffffff", borderOpacity: 20, shadow: 20,
    font: "Segoe UI", size: 16, color: "#ffffff", icon: true, hint: "Search",
  },
  sites: {
    show: true, x: 50, y: 72, size: 52, gap: 28, columns: 6, radius: 14, pad: 12, back: "#1b1c20", backOpacity: 55,
    names: true, font: "Segoe UI", nameSize: 13, color: "#ffffff", shadow: 20, list: [],
  },
  wallpaper: { color: "#17181c", stamp: 0, name: "", fit: "cover", x: 50, y: 50, dim: 0, blur: 0, fade: 0.8 },
};
const MARGIN = 8; // blocks keep this many pixels from the window's edge
const SNAP = 8;
const LARGEST = 3840; // bigger wallpapers are reduced to this many pixels on the long side

const $ = selector => document.querySelector(selector);
const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));
const copy = value => JSON.parse(JSON.stringify(value));
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const drawn = path => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute("d", path);
  svg.append(line);
  return svg;
};

const complete = saved => {
  const full = copy(DEFAULTS);
  for (const part in full) {
    Object.assign(full[part], saved?.[part]);
  }
  return full;
};

// localStorage is only a fast copy, so the page is right from its first frame.
let settings;
let firstRun = false;
try {
  settings = complete(JSON.parse(localStorage.getItem("settings")));
} catch (e) {
  settings = complete();
}
let icons = {}; // site address -> icon Zen has for it

function keepCopy() {
  try {
    localStorage.setItem("settings", JSON.stringify(settings));
  } catch (e) {
    localStorage.removeItem("settings"); // too big for the fast copy: the real one still works
  }
}
const me = String(Math.random());
let saveTimer = 0;
function writeNow() {
  if (!saveTimer) {
    return;
  }
  clearTimeout(saveTimer);
  saveTimer = 0;
  browser.storage.local.set({ settings: { ...copy(settings), by: me } });
  keepCopy();
}
function save() {
  saveTimer ||= setTimeout(writeNow, 150);
}
addEventListener("pagehide", writeNow);
document.addEventListener("visibilitychange", () => document.hidden && writeNow());

/* ---------- drawing ---------- */

const fade = (color, percent) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;
const family = name => `"${name.replace(/["\\]/g, "")}", "Segoe UI", sans-serif`;
const shade = (strength, spread) => (strength ? `0 ${spread / 8}px ${spread}px rgb(0 0 0 / ${strength}%)` : "none");

const blocks = [...document.querySelectorAll(".block")];
const optionsOf = block => settings[block.dataset.block];
let editing = false;

function place(block) {
  const { x, y } = optionsOf(block);
  const { offsetWidth: width, offsetHeight: height } = block;
  if (!width) {
    return;
  }
  // In a small window a block shrinks rather than being cut off.
  const scale = Math.min(1, (innerWidth - 2 * MARGIN) / width, (innerHeight - 2 * MARGIN) / height);
  const left = clamp((x / 100) * innerWidth - (width * scale) / 2, MARGIN, innerWidth - MARGIN - width * scale);
  const top = clamp((y / 100) * innerHeight - (height * scale) / 2, MARGIN, innerHeight - MARGIN - height * scale);
  block.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px) scale(${scale})`;
}

let clockTimer = 0;
function tick() {
  clearTimeout(clockTimer);
  const now = new Date();
  const two = number => String(number).padStart(2, "0");
  const { seconds } = settings.clock;
  const text = `${two(now.getHours())}:${two(now.getMinutes())}${seconds ? `:${two(now.getSeconds())}` : ""}`;
  const time = $("#clock time");
  if (time.textContent != text) {
    time.textContent = text;
    place($("#clock"));
  }
  if (!document.hidden) {
    const step = seconds ? 1000 : 60000;
    clockTimer = setTimeout(tick, step - (now.getTime() % step) + 5);
  }
}
document.addEventListener("visibilitychange", tick);

function drawClock() {
  const { font, size, weight, color, opacity, spacing, shadow } = settings.clock;
  Object.assign($("#clock").style, {
    fontFamily: family(font), fontSize: `${size}px`, fontWeight: weight, color, opacity: opacity / 100,
    letterSpacing: `${spacing / 100}em`, marginInlineEnd: `${-spacing / 100}em`,
    textShadow: shade(shadow, 24),
  });
  tick();
}

function drawSearch() {
  const o = settings.search;
  Object.assign($("#search").style, { width: `${o.width}px`, height: `${o.height}px` });
  Object.assign($("#search form").style, {
    borderRadius: `${o.radius}px`, background: fade(o.back, o.backOpacity),
    backdropFilter: o.blur && o.backOpacity < 100 ? `blur(${o.blur}px)` : "none",
    border: `${o.border}px solid ${fade(o.borderColor, o.borderOpacity)}`, boxShadow: shade(o.shadow, 24),
    fontFamily: family(o.font), fontSize: `${o.size}px`, color: o.color,
  });
  $("#search svg").style.display = o.icon ? "" : "none";
  $("#search input").placeholder = o.hint;
}

const picture = site => site.image || icons[site.url];
const letter = site => (site.name || site.url).trim().charAt(0).toUpperCase();
function drawSites() {
  const o = settings.sites;
  const nav = $("#sites");
  const cell = o.names ? Math.max(o.size, 72) : o.size;
  const count = Math.max(1, Math.min(o.columns, o.list.length));
  Object.assign(nav.style, {
    gridTemplateColumns: `repeat(${count}, ${cell}px)`, gap: `${o.names ? Math.max(o.gap * 0.75, 6) : o.gap}px ${Math.max(0, o.gap - (cell - o.size))}px`,
    fontFamily: family(o.font), fontSize: `${o.nameSize}px`, color: o.color,
  });
  const tile = () => {
    const box = make("span", { className: "tile" });
    Object.assign(box.style, {
      width: `${o.size}px`, height: `${o.size}px`, borderRadius: `${o.radius}px`, padding: `${Math.min(o.pad, o.size / 2 - 4)}px`,
      background: fade(o.back, o.backOpacity), boxShadow: shade(o.shadow, 14),
    });
    return box;
  };
  const items = o.list.map(site => {
    const link = make("a", { className: "site", href: site.url, title: site.url, draggable: false });
    const box = tile();
    if (picture(site)) {
      box.append(make("img", { src: picture(site), alt: "", draggable: false }));
    } else {
      const initial = make("b", { textContent: letter(site) });
      initial.style.fontSize = `${o.size * 0.42}px`;
      box.append(initial);
    }
    link.append(box);
    link.style.width = `${cell}px`;
    if (o.names) {
      const name = make("span", { className: "name", textContent: site.name });
      name.style.textShadow = shade(o.shadow && 60, 6);
      link.append(name);
    } else {
      link.setAttribute("aria-label", site.name);
    }
    return link;
  });
  if (!items.length) {
    const box = tile();
    box.append("+");
    const add = make("button", { type: "button", className: "site", title: "Add your first site" }, box);
    add.append(make("span", { className: "name", textContent: "Add a site" }));
    add.setAttribute("aria-label", "Add a site");
    add.addEventListener("click", () => edit("sites"));
    items.push(add);
  }
  nav.replaceChildren(...items);
}

function drawWallpaper() {
  const o = settings.wallpaper;
  document.body.style.setProperty("--back", o.color);
  Object.assign($("#wallpaper").style, {
    inset: `${-2 * o.blur}px`, filter: o.blur ? `blur(${o.blur}px)` : "none",
    backgroundSize: { cover: "cover", contain: "contain", stretch: "100% 100%", original: "auto", tile: "auto" }[o.fit],
    backgroundRepeat: o.fit == "tile" ? "repeat" : "no-repeat", backgroundPosition: `${o.x}% ${o.y}%`,
  });
  $("#dim").style.opacity = o.dim / 100;
}

// Reading and decoding the image takes a moment. It then fades in over its average color
// instead of popping up. A page loaded in the background waits until it is on screen.
let fading = null;
async function fadeIn(image) {
  const layer = $("#wallpaper");
  fading?.cancel();
  const fade = fading = layer.animate({ opacity: [0, 1] }, {
    duration: settings.wallpaper.fade * 1000, easing: "ease-out", fill: "backwards",
  });
  fade.pause();
  if (document.hidden) {
    await new Promise(resolve => document.addEventListener("visibilitychange", resolve, { once: true }));
  }
  await image.decode().catch(() => {}); // Zen can drop the decoded image while the page is hidden
  if (fade == fading) {
    fade.play();
  }
}

let shownStamp = 0;
let wallpaperURL = "";
async function loadWallpaper() {
  const { stamp } = settings.wallpaper;
  if (stamp == shownStamp) {
    return;
  }
  shownStamp = stamp;
  let url = "";
  const image = new Image();
  if (stamp) {
    const { wallpaper } = await browser.storage.local.get("wallpaper");
    if (wallpaper) {
      url = URL.createObjectURL(wallpaper);
      image.src = url;
      await image.decode().catch(() => {});
    }
  }
  if (stamp != shownStamp) {
    URL.revokeObjectURL(url); // another one was chosen meanwhile
    return;
  }
  if (url && !wallpaperURL) {
    fadeIn(image); // replacing one image by another needs no fade: there is no gap
  }
  $("#wallpaper").style.backgroundImage = url ? `url("${url}")` : "none";
  URL.revokeObjectURL(wallpaperURL);
  wallpaperURL = url;
  const preview = $(".preview");
  if (preview) {
    preview.style.backgroundImage = url ? `url("${url}")` : "none";
  }
}

const drawing = { clock: drawClock, search: drawSearch, sites: drawSites, wallpaper: drawWallpaper };
function draw(part) {
  drawing[part]();
  const block = document.getElementById(part);
  if (part != "wallpaper") {
    block.hidden = !settings[part].show && !editing;
    block.classList.toggle("off", !settings[part].show);
    place(block);
  }
}
const drawAll = () => Object.keys(drawing).forEach(draw);

/* ---------- searching ---------- */

const ADDRESS = /^(localhost|\d{1,3}(\.\d{1,3}){3}|([\p{L}\d]([\p{L}\d-]*[\p{L}\d])?\.)+[\p{L}]{2,})(:\d+)?([/?#]\S*)?$/iu;
function asAddress(text) {
  if (/^https?:\/\/\S+$/i.test(text)) {
    return URL.canParse(text) ? text : null;
  }
  if (!ADDRESS.test(text)) {
    return null;
  }
  const local = /^(localhost|\d{1,3}(\.\d{1,3}){3})([:/?#]|$)/i.test(text);
  return `${local ? "http" : "https"}://${text}`;
}
$("#search form").addEventListener("submit", event => {
  event.preventDefault();
  const text = $("#search input").value.trim();
  if (!text) {
    return;
  }
  const address = asAddress(text);
  if (address) {
    location.href = address;
  } else {
    browser.search.query({ text, disposition: "CURRENT_TAB" });
  }
});

/* ---------- editing: moving blocks ---------- */

let chosen = "clock";
function edit(tab = chosen) {
  editing = true;
  document.body.classList.add("editing");
  $("#panel").hidden = false;
  for (const block of blocks) {
    block.tabIndex = 0;
  }
  drawAll();
  choose(tab);
}
function done() {
  editing = false;
  document.body.classList.remove("editing");
  $("#panel").hidden = true;
  for (const block of blocks) {
    block.removeAttribute("tabindex");
  }
  drawAll();
  writeNow();
  showButton();
}

const centre = block => {
  const box = block.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
};
function moveTo(block, x, y) {
  const { width, height } = centre(block);
  const options = optionsOf(block);
  const percent = (value, size, whole) =>
    Math.round((clamp(value, MARGIN + size / 2, whole - MARGIN - size / 2) / whole) * 10000) / 100;
  options.x = percent(x, width, innerWidth);
  options.y = percent(y, height, innerHeight);
  place(block);
  showPosition();
  save();
}
const nearest = (value, targets) => targets.find(target => Math.abs(target - value) <= SNAP);
function guide(line, side, at) {
  line.hidden = at === undefined;
  line.style[side] = `${Math.round(at ?? 0)}px`;
}

for (const block of blocks) {
  block.addEventListener("pointerdown", event => {
    if (!editing || event.button) {
      return;
    }
    event.preventDefault();
    block.focus();
    choose(block.dataset.block);
    block.setPointerCapture(event.pointerId);
    const from = centre(block);
    const others = blocks.filter(other => other != block && !other.hidden).map(centre);
    const move = now => {
      let x = from.x + now.clientX - event.clientX;
      let y = from.y + now.clientY - event.clientY;
      const snapX = now.altKey ? undefined : nearest(x, [innerWidth / 2, ...others.map(other => other.x)]);
      const snapY = now.altKey ? undefined : nearest(y, [innerHeight / 2, ...others.map(other => other.y)]);
      document.body.classList.add("moving");
      guide($("#guide-x"), "left", snapX);
      guide($("#guide-y"), "top", snapY);
      moveTo(block, snapX ?? x, snapY ?? y);
    };
    const stop = () => {
      block.removeEventListener("pointermove", move);
      document.body.classList.remove("moving");
      guide($("#guide-x"), "left");
      guide($("#guide-y"), "top");
    };
    block.addEventListener("pointermove", move);
    block.addEventListener("lostpointercapture", stop, { once: true });
  });
  block.addEventListener("click", event => {
    if (editing) {
      event.preventDefault();
    }
  }, true);
  block.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (editing && step && event.target == block) {
      event.preventDefault();
      choose(block.dataset.block);
      const { x, y } = centre(block);
      const far = event.shiftKey ? 10 : 1;
      moveTo(block, x + step[0] * far, y + step[1] * far);
    }
  });
}

/* ---------- editing: the panel ---------- */

const PLACE = [
  { head: "Position" },
  { key: "x", name: "Across", range: [0, 100, 0.1], unit: "%" },
  { key: "y", name: "Down", range: [0, 100, 0.1], unit: "%" },
];
const PANEL = {
  clock: {
    title: "Clock",
    rows: [
      { key: "show", name: "Show clock", on: true },
      { key: "seconds", name: "Show seconds", on: true },
      { head: "Text" },
      { key: "font", name: "Font", font: true },
      { key: "size", name: "Size", range: [16, 500, 1] },
      { key: "weight", name: "Thickness", range: [100, 900, 100] },
      { key: "spacing", name: "Spacing", range: [-10, 40, 1] },
      { key: "color", name: "Color", color: true },
      { key: "opacity", name: "Opacity", range: [5, 100, 1] },
      { key: "shadow", name: "Shadow", range: [0, 100, 1] },
      ...PLACE,
    ],
  },
  search: {
    title: "Search",
    rows: [
      { key: "show", name: "Show search", on: true },
      { head: "Shape" },
      { key: "width", name: "Width", range: [160, 1400, 1] },
      { key: "height", name: "Height", range: [28, 120, 1] },
      { key: "radius", name: "Roundness", range: [0, 60, 1] },
      { head: "Background" },
      { key: "back", name: "Color", color: true },
      { key: "backOpacity", name: "Opacity", range: [0, 100, 1] },
      { key: "blur", name: "Blur behind", range: [0, 40, 1] },
      { key: "shadow", name: "Shadow", range: [0, 100, 1] },
      { head: "Border" },
      { key: "border", name: "Thickness", range: [0, 8, 1] },
      { key: "borderColor", name: "Color", color: true },
      { key: "borderOpacity", name: "Opacity", range: [0, 100, 1] },
      { head: "Text" },
      { key: "font", name: "Font", font: true },
      { key: "size", name: "Size", range: [10, 48, 1] },
      { key: "color", name: "Color", color: true },
      { key: "hint", name: "Empty text", text: true },
      { key: "icon", name: "Search icon", on: true },
      ...PLACE,
    ],
  },
  sites: {
    title: "Sites",
    rows: [
      { key: "show", name: "Show sites", on: true },
      { head: "Your sites" },
      { build: siteList },
      { head: "Icons" },
      { key: "size", name: "Size", range: [20, 160, 1] },
      { key: "gap", name: "Gap", range: [0, 120, 1] },
      { key: "columns", name: "Per row", range: [1, 16, 1] },
      { key: "radius", name: "Roundness", range: [0, 80, 1] },
      { key: "pad", name: "Inner space", range: [0, 40, 1] },
      { key: "back", name: "Tile color", color: true },
      { key: "backOpacity", name: "Tile opacity", range: [0, 100, 1] },
      { key: "shadow", name: "Shadow", range: [0, 100, 1] },
      { head: "Names" },
      { key: "names", name: "Show names", on: true },
      { key: "font", name: "Font", font: true },
      { key: "nameSize", name: "Size", range: [8, 32, 1] },
      { key: "color", name: "Color", color: true },
      ...PLACE,
    ],
  },
  wallpaper: {
    title: "Wallpaper",
    rows: [
      { build: wallpaperPicker },
      { key: "fit", name: "Fit", pick: { cover: "Fill the window", contain: "Show whole image", stretch: "Stretch", original: "Original size", tile: "Repeat" } },
      { key: "x", name: "Left / right", range: [0, 100, 1] },
      { key: "y", name: "Up / down", range: [0, 100, 1] },
      { key: "dim", name: "Darken", range: [0, 90, 1] },
      { key: "blur", name: "Blur", range: [0, 40, 1] },
      { key: "fade", name: "Fade in (s)", range: [0, 5, 0.1] },
      { head: "Behind the image" },
      { key: "color", name: "Color", color: true },
    ],
  },
};

const tabButtons = Object.entries(PANEL).map(([part, { title }]) => {
  const button = make("button", { type: "button", textContent: title });
  button.setAttribute("role", "tab");
  button.dataset.part = part;
  button.addEventListener("click", () => choose(part));
  return button;
});
$("#tabs").append(...tabButtons);
$("#tabs").addEventListener("keydown", event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (step) {
    const at = tabButtons.findIndex(button => button.dataset.part == chosen);
    const next = tabButtons[(at + step + tabButtons.length) % tabButtons.length];
    choose(next.dataset.part);
    next.focus();
  }
});

let shownTab = "";
function choose(part, again = false) {
  chosen = part;
  for (const button of tabButtons) {
    const selected = button.dataset.part == part;
    button.setAttribute("aria-selected", selected);
    button.tabIndex = selected ? 0 : -1;
  }
  for (const block of blocks) {
    block.classList.toggle("chosen", block.dataset.block == part);
  }
  if (shownTab == part && !again) {
    showPosition();
    return;
  }
  const at = shownTab == part ? $("#options").scrollTop : 0;
  shownTab = part;
  const change = (key, value) => {
    settings[part][key] = value;
    draw(part);
    save();
  };
  const reset = make("button", { type: "button", className: "link", textContent: `Reset ${PANEL[part].title.toLowerCase()} to default` });
  reset.addEventListener("click", () => {
    const { list, stamp, name } = settings[part]; // your sites and image stay
    settings[part] = { ...copy(DEFAULTS[part]), ...(list && { list }), ...(stamp && { stamp, name }) };
    draw(part);
    save();
    choose(part, true);
  });
  $("#options").replaceChildren(
    ...PANEL[part].rows.map(row => buildRow(row, settings[part], change)),
    make("div", { className: "buttons" }, reset)
  );
  $("#options").scrollTop = at;
}

const positionInputs = {};
function showPosition() {
  if (!editing || chosen == "wallpaper") {
    return;
  }
  for (const key of ["x", "y"]) {
    for (const input of positionInputs[key] || []) {
      if (input != document.activeElement) {
        input.value = Math.round(settings[chosen][key] * 10) / 10;
      }
    }
  }
}

function buildRow(row, options, change) {
  if (row.head) {
    return make("h2", { textContent: row.head });
  }
  if (row.build) {
    return row.build();
  }
  const label = make("label", { className: "row" }, make("span", { textContent: row.name }));
  const value = options[row.key];
  if (row.on) {
    const box = make("input", { type: "checkbox", checked: value });
    box.addEventListener("change", () => change(row.key, box.checked));
    label.append(box);
  } else if (row.range) {
    const [min, max, step] = row.range;
    const slider = make("input", { type: "range", min, max, step, value });
    const number = make("input", { type: "number", min, max, step, value: Math.round(value * 10) / 10 });
    number.setAttribute("aria-label", row.name);
    slider.addEventListener("input", () => {
      number.value = slider.value;
      change(row.key, Number(slider.value));
    });
    number.addEventListener("input", () => {
      if (number.value !== "" && number.valueAsNumber >= min && number.valueAsNumber <= max) {
        slider.value = number.value;
        change(row.key, number.valueAsNumber);
      }
    });
    number.addEventListener("change", () => {
      const fixed = clamp(number.valueAsNumber || min, min, max);
      number.value = slider.value = fixed;
      change(row.key, fixed);
    });
    label.append(slider, number);
    if (row.unit) {
      positionInputs[row.key] = [slider, number];
    }
  } else if (row.color) {
    const well = make("input", { type: "color", value });
    const hex = make("input", { type: "text", className: "hex", value, maxLength: 7, spellcheck: false });
    hex.setAttribute("aria-label", `${row.name} code`);
    well.addEventListener("input", () => {
      hex.value = well.value;
      change(row.key, well.value);
    });
    hex.addEventListener("input", () => {
      const code = hex.value.trim().replace(/^#?/, "#");
      if (/^#[\da-f]{6}$/i.test(code)) {
        well.value = code;
        change(row.key, code.toLowerCase());
      }
    });
    hex.addEventListener("change", () => (hex.value = well.value));
    label.append(well, hex);
  } else if (row.pick) {
    const list = make("select", { className: "grow" }, ...Object.entries(row.pick).map(([key, name]) => new Option(name, key)));
    list.value = value;
    list.addEventListener("change", () => change(row.key, list.value));
    label.append(list);
  } else if (row.text) {
    const field = make("input", { type: "text", className: "grow", value });
    field.addEventListener("input", () => change(row.key, field.value));
    label.append(field);
  } else if (row.font) {
    const holder = make("div", { className: "row" }, make("span", { textContent: row.name }));
    holder.append(fontPicker(value, name => change(row.key, name)));
    return holder;
  }
  return label;
}

/* ---------- fonts ---------- */

let fontNames;
const allFonts = () => (fontNames ||= browser.newTabHelp.fonts().catch(() => ["Segoe UI", "Arial", "Georgia", "Consolas"]));
function fontPicker(value, change) {
  const input = make("input", { type: "text", value, spellcheck: false, autocomplete: "off" });
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-label", "Font");
  input.setAttribute("aria-expanded", "false");
  const list = make("ul", { hidden: true });
  list.setAttribute("role", "listbox");
  let current = value;
  let marked = null;
  const mark = item => {
    marked?.setAttribute("aria-selected", "false");
    marked = item;
    marked?.setAttribute("aria-selected", "true");
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.value = current;
  };
  const take = name => {
    current = name;
    change(name);
    close();
  };
  const open = async filter => {
    const wanted = filter.toLowerCase();
    const names = (await allFonts()).filter(name => name.toLowerCase().includes(wanted));
    if (document.activeElement != input) {
      return;
    }
    list.replaceChildren(...names.map(name => {
      const item = make("li", { textContent: name });
      item.style.fontFamily = family(name);
      item.setAttribute("role", "option");
      return item;
    }));
    if (!names.length) {
      list.append(make("p", { textContent: "No installed font has that name." }));
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    marked = null;
    mark([...list.children].find(item => item.textContent == current) || list.querySelector("li"));
    marked?.scrollIntoView({ block: "nearest" });
  };
  input.addEventListener("focus", () => {
    input.select();
    open("");
  });
  input.addEventListener("click", () => {
    if (input.value == current && input.selectionStart == input.selectionEnd) {
      input.select(); // so that typing replaces the name
    }
    if (list.hidden) {
      open("");
    }
  });
  input.addEventListener("input", () => open(input.value));
  input.addEventListener("blur", close);
  input.addEventListener("keydown", event => {
    if (event.key == "ArrowDown" || event.key == "ArrowUp") {
      event.preventDefault();
      if (list.hidden) {
        open("");
        return;
      }
      const next = event.key == "ArrowDown" ? marked?.nextElementSibling : marked?.previousElementSibling;
      if (next) {
        mark(next);
        next.scrollIntoView({ block: "nearest" });
        change(next.textContent); // try it on the page while browsing the list
      }
    } else if (event.key == "Enter" && marked && !list.hidden) {
      event.preventDefault();
      take(marked.textContent);
    } else if (event.key == "Escape" && !list.hidden) {
      event.stopPropagation();
      change(current);
      close();
    }
  });
  list.addEventListener("mousedown", event => {
    event.preventDefault(); // keeps the field focused, so the list doesn't close first
    const item = event.target.closest("li");
    if (item) {
      take(item.textContent);
    }
  });
  return make("div", { className: "fonts grow" }, input, list);
}

/* ---------- sites ---------- */

let formFor = null; // null: closed, -1: a new site, otherwise the place in the list
const refreshSites = () => {
  draw("sites");
  save();
  choose("sites", true);
};
function toolButton(name, path, action) {
  const button = make("button", { type: "button", className: "tool", title: name }, drawn(path));
  button.setAttribute("aria-label", name);
  if (action) {
    button.addEventListener("click", action);
  }
  return button;
}
function siteList() {
  const sites = settings.sites.list;
  const list = make("ul", { className: "list" });
  sites.forEach((site, index) => {
    if (formFor === index) {
      list.append(make("li", {}, siteForm(site)));
      return;
    }
    const mini = make("span", { className: "mini" });
    mini.append(picture(site) ? make("img", { src: picture(site), alt: "" }) : letter(site));
    const grip = toolButton(`Move ${site.name} (drag, or press the up and down arrows)`, "M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01");
    grip.classList.add("grip");
    const item = make("li", {}, grip, mini,
      make("span", { className: "text" }, make("span", { textContent: site.name }), make("small", { textContent: site.url.replace(/^https?:\/\/(www\.)?|\/$/g, "") })),
      toolButton(`Edit ${site.name}`, "M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3", () => {
        formFor = index;
        choose("sites", true);
      }),
      toolButton(`Remove ${site.name}`, "M6 6l12 12M18 6L6 18", () => {
        sites.splice(index, 1);
        formFor = null;
        refreshSites();
      })
    );
    item.site = site;
    grip.addEventListener("pointerdown", event => {
      event.preventDefault();
      item.classList.add("held");
      const move = now => {
        const over = [...list.children].find(other => {
          const box = other.getBoundingClientRect();
          return other != item && other.site && now.clientY > box.top && now.clientY < box.bottom;
        });
        if (over) {
          const box = over.getBoundingClientRect();
          over[now.clientY < box.top + box.height / 2 ? "before" : "after"](item);
        }
      };
      // On the window: a row that changes place in the list would lose the pointer.
      const drop = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", drop);
        removeEventListener("pointercancel", drop);
        settings.sites.list = [...list.children].map(other => other.site).filter(Boolean);
        refreshSites();
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", drop);
      addEventListener("pointercancel", drop);
    });
    grip.addEventListener("keydown", event => {
      const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (step && sites[index + step]) {
        event.preventDefault();
        sites.splice(index + step, 0, ...sites.splice(index, 1));
        refreshSites();
        document.querySelectorAll(".grip")[index + step]?.focus();
      }
    });
    list.append(item);
  });
  const box = make("div", {}, list);
  if (formFor === -1 || !sites.length) {
    box.append(siteForm());
  } else {
    const add = make("button", { type: "button", className: "plain", textContent: "Add a site" });
    add.addEventListener("click", () => {
      formFor = -1;
      choose("sites", true);
      $("#site-form input").focus();
    });
    box.append(make("div", { className: "buttons" }, add));
  }
  return box;
}

function siteForm(site) {
  let image = site?.image || "";
  const address = make("input", { type: "text", className: "grow", value: site?.url || "", placeholder: "youtube.com", spellcheck: false });
  const name = make("input", { type: "text", className: "grow", value: site?.name || "", placeholder: "Taken from the address if empty" });
  const problem = make("p", { className: "error", hidden: true });
  problem.setAttribute("role", "alert");
  const complain = text => {
    problem.textContent = text;
    problem.hidden = !text;
  };
  const own = make("button", { type: "button", className: "plain" });
  const back = make("button", { type: "button", className: "link", textContent: "Use the site's icon" });
  const showImage = () => {
    own.textContent = image ? "Change image" : "Choose an image";
    back.hidden = !image;
  };
  showImage();
  own.addEventListener("click", async () => {
    const file = await chooseFile();
    if (file) {
      try {
        image = await smallIcon(file);
        complain("");
      } catch (e) {
        complain(CANT_OPEN);
      }
      showImage();
    }
  });
  back.addEventListener("click", () => {
    image = "";
    showImage();
  });
  const form = make("form", { id: "site-form", className: "grow" },
    make("label", { className: "row" }, make("span", { textContent: "Address" }), address),
    make("label", { className: "row" }, make("span", { textContent: "Name" }), name),
    make("div", { className: "row" }, make("span", { textContent: "Icon" }), own, back),
    problem
  );
  const buttons = make("div", { className: "buttons" }, make("button", { type: "submit", className: "main", textContent: site ? "Save" : "Add site" }));
  if (site || settings.sites.list.length) {
    const cancel = make("button", { type: "button", className: "plain", textContent: "Cancel" });
    cancel.addEventListener("click", () => {
      formFor = null;
      choose("sites", true);
    });
    buttons.append(cancel);
  }
  form.append(buttons);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const url = asAddress(address.value.trim());
    if (!url) {
      complain("Enter a web address, for example youtube.com.");
      address.focus();
      return;
    }
    const full = new URL(url);
    const plain = full.hostname.replace(/^www\./, "").split(".")[0];
    const made = { url: full.href, name: name.value.trim() || plain.charAt(0).toUpperCase() + plain.slice(1), ...(image && { image }) };
    if (site) {
      settings.sites.list[settings.sites.list.indexOf(site)] = made;
    } else {
      settings.sites.list.push(made);
    }
    formFor = null;
    refreshSites();
    findIcons();
  });
  return form;
}

// Zen gets a site's icon when you visit it, so look again for the ones still missing.
async function findIcons() {
  const found = {};
  await Promise.all(settings.sites.list.map(async ({ url }) => {
    const icon = await browser.newTabHelp.icon(url).catch(() => null);
    if (icon && icon != icons[url]) {
      found[url] = icon;
    }
  }));
  if (Object.keys(found).length) {
    const wanted = new Set(settings.sites.list.map(site => site.url));
    icons = Object.fromEntries(Object.entries({ ...icons, ...found }).filter(([url]) => wanted.has(url)));
    draw("sites");
    if (editing && chosen == "sites" && formFor === null) {
      choose("sites", true);
    }
    browser.storage.local.set({ icons });
  }
}

/* ---------- images ---------- */

const CANT_OPEN = "Zen can't open that image. Try a JPG, PNG, WebP, AVIF or GIF file.";
const chooseFile = () => new Promise(resolve => {
  const input = make("input", { type: "file", accept: "image/*" });
  input.addEventListener("change", () => resolve(input.files[0]));
  input.addEventListener("cancel", () => resolve(null));
  input.click();
});
async function opened(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = Object.assign(new Image(), { src: url });
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function reduced(image, longest) {
  const width = image.naturalWidth || longest;
  const height = image.naturalHeight || longest;
  const scale = Math.min(1, longest / Math.max(width, height));
  const canvas = make("canvas", { width: Math.round(width * scale), height: Math.round(height * scale) });
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const smallIcon = async file => reduced(await opened(file), 160).toDataURL("image/png");

async function setWallpaper(file) {
  const image = await opened(file);
  let blob = new Blob([file], { type: file.type }); // a copy: the original file can be moved or deleted
  if (Math.max(image.naturalWidth, image.naturalHeight) > LARGEST && !/gif|svg/.test(file.type)) {
    const canvas = reduced(image, LARGEST);
    blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.95));
  }
  // The image's average color fills the window in the moment before the image is there.
  const [red, green, blue] = (() => {
    const dot = make("canvas", { width: 1, height: 1 }).getContext("2d");
    dot.drawImage(reduced(image, 64), 0, 0, 1, 1);
    return dot.getImageData(0, 0, 1, 1).data;
  })();
  await browser.storage.local.set({ wallpaper: blob });
  Object.assign(settings.wallpaper, {
    stamp: Date.now(), name: file.name,
    color: `#${[red, green, blue].map(part => part.toString(16).padStart(2, "0")).join("")}`,
  });
  await loadWallpaper();
}
function wallpaperPicker() {
  const has = settings.wallpaper.stamp;
  const pick = make("button", { type: "button", className: has ? "plain" : "main", textContent: has ? "Change image" : "Choose an image" });
  const problem = make("p", { className: "error", hidden: true });
  problem.setAttribute("role", "alert");
  pick.addEventListener("click", async () => {
    const file = await chooseFile();
    if (!file) {
      return;
    }
    pick.disabled = true;
    try {
      await setWallpaper(file);
      draw("wallpaper");
      save();
      choose("wallpaper", true);
    } catch (e) {
      console.error(e);
      problem.textContent = CANT_OPEN;
      problem.hidden = false;
      pick.disabled = false;
    }
  });
  const box = make("div", {});
  const buttons = make("div", { className: "buttons" }, pick);
  if (has) {
    const preview = make("div", { className: "preview" });
    preview.style.backgroundImage = wallpaperURL ? `url("${wallpaperURL}")` : "none";
    const remove = make("button", { type: "button", className: "plain", textContent: "Remove" });
    remove.addEventListener("click", () => {
      Object.assign(settings.wallpaper, { stamp: 0, name: "" });
      browser.storage.local.remove("wallpaper");
      loadWallpaper();
      save();
      choose("wallpaper", true);
    });
    buttons.append(remove);
    box.append(preview, buttons, make("p", { textContent: settings.wallpaper.name }));
  } else {
    box.append(buttons);
  }
  box.append(problem);
  return box;
}

/* ---------- the button that opens the panel ---------- */

let buttonTimer = 0;
function showButton() {
  $("#open").classList.add("seen");
  clearTimeout(buttonTimer);
  if (!firstRun) {
    buttonTimer = setTimeout(() => $("#open").classList.remove("seen"), 1800);
  }
}
addEventListener("pointermove", showButton);
$("#open").addEventListener("click", () => {
  edit();
  $("#tabs [aria-selected='true']").focus();
});
$("#done").addEventListener("click", done);
addEventListener("keydown", event => {
  if (event.key == "Escape" && editing) {
    done();
  }
});

/* ---------- start ---------- */

addEventListener("resize", () => blocks.forEach(place));
document.fonts.addEventListener("loadingdone", () => blocks.forEach(place));

// Another new tab was customized (Zen also keeps one ready in the background).
browser.storage.onChanged.addListener((changes, area) => {
  if (area != "local") {
    return;
  }
  const now = changes.settings?.newValue;
  if (now && now.by != me && !saveTimer) {
    settings = complete(now);
    firstRun = false;
    drawAll();
    loadWallpaper();
    if (editing) {
      choose(chosen, true);
    }
  }
  if (changes.icons?.newValue) {
    icons = changes.icons.newValue;
    draw("sites");
  }
});

drawAll();
(async () => {
  const saved = await browser.storage.local.get(["settings", "icons"]);
  icons = saved.icons || {};
  if (saved.settings) {
    settings = complete(saved.settings);
    keepCopy();
  } else {
    firstRun = true;
    showButton();
  }
  drawAll();
  await loadWallpaper();
  document.documentElement.dataset.ready = "true";
  findIcons();
})();
