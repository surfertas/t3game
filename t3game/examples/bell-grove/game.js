/* global Phaser */
const names = ["Pip", "Fern", "Nova"];
const interval = 8 * 60 * 60 * 1000;
const maxHP = (wins) => 12 + 2 * wins;
const fresh = () => ({
  hp: 7,
  wins: 0,
  tier: 0,
  streak: 0,
  misses: 0,
  last: Date.now(),
  remainder: 0,
});

function valid(s) {
  return (
    s &&
    ["hp", "wins", "tier", "streak", "misses", "last", "remainder"].every(
      (key) => Number.isSafeInteger(s[key]) && s[key] >= 0,
    ) &&
    s.hp <= maxHP(s.wins) &&
    s.tier <= 5 &&
    s.remainder < interval
  );
}

function returnHome(s) {
  const now = Math.max(s.last, Date.now());
  const away = now - s.last + s.remainder;
  const lost = Math.min(s.hp, Math.floor(away / interval));
  s.hp -= lost;
  s.last = now;
  s.remainder = s.hp ? away % interval : 0;
  return lost;
}

// Select a familiar encounter every fourth trip. Only independent frontier
// wins unlock a new rule. A recovery never changes the frontier.
function encounter(s) {
  const review = s.wins % 4 === 3;
  const tier = s.hp === 0 ? 0 : Math.max(0, s.tier - Number(review));
  const n = s.wins;
  if (tier < 2 || (tier >= 3 && n % 5 === 0)) {
    const budget = s.hp === 0 ? 6 : 8 + ((n * 3) % 5);
    const green = s.hp === 0 ? 4 : 3 + ((n * 5 + 2) % (budget - 4));
    const heal = tier === 0 ? 1 : 2 + (n % tier);
    const heat = tier === 0 ? 1 : 1 + ((n + 1) % tier);
    return {
      review,
      budget,
      heal,
      heat,
      food: green * heal,
      fire: (budget - green) * heat,
      start: s.hp === 0 ? 2 : n % 2 ? budget - 1 : 1 + ((n + 2) % (green - 1)),
    };
  }
  const budget = 9 + ((n * 7) % 6) + tier;
  const frost = tier < 3 ? 0 : 1 + ((n * 3) % tier);
  const fog = tier < 4 ? 0 : 1 + ((n * 7) % 3);
  // A rectangle with fixed sum of sides is largest when balanced.
  const span = budget - frost - fog;
  const target = Math.floor((span * span) / 4) - (tier === 2 ? 1 : 0);
  return { review, budget, frost, fog, target, start: n % 2 ? budget - 1 : 1 };
}

globalThis.GameScene = class GameScene extends Phaser.Scene {
  create() {
    this.surface = this.textures.createCanvas("grove", 960, 540);
    this.add.image(0, 0, "grove").setOrigin(0);
    this.saves = [];
    this.local = true;
    let selected = 0;
    try {
      selected = names.indexOf(localStorage.getItem("grove.current"));
    } catch {
      this.local = false;
    }
    this.open(Math.max(0, selected));
    this.input.keyboard.on("keydown", ({ code, repeat }) => {
      if (code === "ArrowLeft") this.move(-1);
      if (code === "ArrowRight") this.move(1);
      if (repeat) return;
      if (code === "Space" || code === "Enter") this.cast();
      if (code === "KeyR") this.reset();
      if (code === "KeyP") this.swap();
    });
    this.input.on("pointerdown", ({ x, y }) => {
      if (x > 787 && y < 83) this.swap();
      if (y < 403 || y > 486) return;
      if (x > 697 && x < 930) this.cast();
      if (x > 565 && x < 667) this.move(1);
      if (x > 35 && x < 127) this.move(-1);
    });
    const leave = () => {
      if (!this.away) this.save();
      this.away = true;
    };
    const resume = () => {
      if (!this.away || document.hidden) return;
      this.away = false;
      this.open(this.slot);
    };
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", () => (document.hidden ? leave() : resume()));
    this.time.addEvent({
      delay: 60000,
      loop: true,
      callback: () => {
        if (!this.away) this.save();
      },
    });
  }

  swap() {
    this.save();
    this.open((this.slot + 1) % names.length);
  }

  open(slot) {
    this.slot = slot;
    this.pet = names[slot];
    let state = this.saves[slot];
    if (this.local) {
      try {
        const stored = JSON.parse(localStorage.getItem("grove." + this.pet));
        if (valid(stored)) state = stored;
      } catch {
        this.local = false;
      }
    }
    this.state = state ?? fresh();
    const lost = returnHome(this.state);
    this.save();
    this.reset(lost ? "Away  −" + lost + " HP" : "");
  }

  save() {
    this.state.last = Math.max(this.state.last, Date.now());
    this.saves[this.slot] = this.state;
    if (!this.local) return;
    try {
      localStorage.setItem("grove." + this.pet, JSON.stringify(this.state));
      localStorage.setItem("grove.current", this.pet);
    } catch {
      this.local = false;
    }
  }

  reset(note = "") {
    this.quest = encounter(this.state);
    this.power = this.quest.start;
    this.won = false;
    this.note = note;
    this.draw();
    this.registry.set("phase", "ready");
  }

  move(delta) {
    if (this.won) return;
    this.power = Phaser.Math.Clamp(this.power + delta, 1, this.quest.budget - 1);
    this.note = "";
    this.draw();
  }

  result() {
    const q = this.quest;
    const a = this.power,
      b = q.budget - a;
    if (q.food) {
      const shortage = q.food - a * q.heal;
      const cold = q.fire - b * q.heat;
      return {
        a,
        b,
        missing: shortage > 0 ? shortage + " more sap" : cold > 0 ? cold + " more heat" : "",
      };
    }
    const lit = Math.max(0, a - q.frost) * Math.max(0, b - q.fog);
    return { a, b, lit, missing: lit < q.target ? q.target - lit + " more lights" : "" };
  }

  cast() {
    if (this.won) return this.reset();
    const s = this.state,
      q = this.quest;
    const { missing } = this.result();
    if (missing) {
      const shield = s.wins >= 3 && !s.misses;
      s.misses++;
      if (!shield && s.hp > 0) {
        s.hp--;
        if (!s.hp) {
          s.remainder = 0;
          this.save();
          this.reset("Asleep  ·  Brew to wake");
          return;
        }
      }
      this.note = (shield ? "Guard!  " : s.hp ? "−1 HP  ·  " : "") + "Need " + missing;
    } else {
      const recovery = !s.hp;
      if (!recovery && !q.review) {
        s.streak = s.misses ? 0 : s.streak + 1;
        if (s.streak >= 2) {
          s.tier = Math.min(5, s.tier + 1);
          s.streak = 0;
        } else if (s.misses >= 2) s.tier = Math.max(0, s.tier - 1);
      }
      s.misses = 0;
      s.wins++;
      const heal = Math.min(maxHP(s.wins) - s.hp, (q.food || 5) + (s.wins >= 6 ? 3 : 0));
      s.hp += heal;
      this.note = (recovery ? "Awake!  " : this.pet + "  ") + "+" + heal + " HP   ·   +2 max HP";
      this.won = true;
    }
    this.save();
    this.draw();
    this.registry.set("phase", this.won ? "won" : "playing");
  }
  draw() {
    const c = this.surface.getContext();
    const box = (x, y, w, h, fill) => {
      c.fillStyle = fill;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const disk = (x, y, r, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    };
    const glow = (x, y, r, color) => {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "transparent");
      box(x - r, y - r, 2 * r, 2 * r, gradient);
    };
    const label = (str, x, y, size, color, align = "left", font = "system-ui") => {
      c.textAlign = align;
      c.font = "bold " + size + "px " + font;
      c.fillStyle = color;
      c.fillText(str, x, y);
    };
    const panel = (x, y, w, h, color, edge) => {
      c.fillStyle = color;
      c.strokeStyle = edge;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(x, y, w, h, 14);
      c.fill();
      c.stroke();
    };
    const gold = "#ffda80",
      ice = "#c5f5f0",
      white = "#f4f8ea",
      ink = "#0a1b29";
    let seed = 49;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const sky = c.createLinearGradient(0, 0, 0, 396);
    sky.addColorStop(0, "#080f24");
    sky.addColorStop(0.47, "#20445b");
    sky.addColorStop(1, "#548e89");
    box(0, 0, 960, 540, sky);
    glow(318, 167, 140, "#8de4cf66");
    disk(318, 167, 40, "#fbefbe");
    for (let i = 0; i < 155; i++) box(rand() * 960, rand() * 280, 2, 2, "#eafac699");
    for (let j = 0; j < 3; j++) {
      const shade = ["#24495d", "#163747", "#0c2634"][j];
      for (let i = 0; i < 28; i++) {
        const x = rand() * 1030 - 34,
          y = 180 + j * 47 + rand() * 66;
        box(x - 3, y, 6, 405 - y, shade);
        for (let t = 0; t < 24; t++) {
          const w = 4 + t * 0.92 + (t % 7) * 1.9;
          box(x - w, y + t * 5, Math.round(w * 2), 6, shade);
        }
      }
    }
    for (const x of [18, 938, 398]) {
      box(x - 21, 0, 46, 387, "#0b1f30");
      box(x - 8, 0, 7, 387, "#102c3a");
      for (let k = 0; k < 24; k++)
        disk(x + rand() * 148 - 72, rand() * 110 - 35, 12 + rand() * 26, "#0b1f30");
    }
    for (let i = 0; i < 74; i++) {
      const x = rand() * 960,
        y = 121 + rand() * 255;
      glow(x, y, 8, "#b2ff8488");
      box(x, y, 2, 2, "#f7ffa4");
    }
    box(0, 345, 960, 60, "#081e29");
    for (let i = 0; i < 150; i++) {
      const x = rand() * 960,
        y = 332 + rand() * 36;
      box(x, y, 12 + Math.floor(rand() * 36), 5, i % 2 ? "#155050" : "#21675b");
    }
    box(0, 0, 960, 90, "#081726e8");
    label("Bell Grove", 39, 55, 37, white, "left", "Georgia");

    const s = this.state,
      q = this.quest;
    const { a: width, b: height, lit } = this.result();
    const resting = s.hp === 0;
    const title = this.won
      ? this.note
      : resting
        ? "Wake " + this.pet + " with a warm brew"
        : q.food
          ? "Brew a tonic for " + this.pet
          : "Light " + q.target + " lanterns to warm " + this.pet;
    label(title, 274, 43, 22, this.won ? gold : ice);
    label("Away  ·  1 HP every 8 hours", 275, 68, 15, "#a3bdcf");
    panel(785, 21, 141, 46, "#102639", "#36516a");
    label("Switch pet  ›", 855, 50, 16, ice, "center");
    const rows = [
      "             k              k",
      "             ko            ok",
      "             kyo    kk    oyk",
      "             kooggggggggggoog",
      "       g     ggggllllllgggggg",
      "      gg    gggllllllggggggggg",
      "     glgg   gggllggggggggggggg",
      "    glggg   gggggggwwwkgggggggg",
      "   glgvggg ggggggggwwwkgggggggg",
      "   ggvvvgggggggggggkkkggggggggggg",
      "  ggvvvggggggggggggggggggggggkgkgg",
      "  ggvvgggggggggggggooogggggggggggg",
      "   gvgggggggggggggggggggggkkkkkkg",
      "   ggggggggggggggggyyyyyyyyyyyyy",
      "    ggggggggggggggyyyyyyyyyyy",
      " gg   gggggggggggggyyyyyyy",
      "gggg  gggggggggggggyyyyyyyy",
      " ggggggggggggggggggygggyyyy",
      "  ggggggggggggggggggggggyy",
      "    gggggggggggggggyyyyyy",
      "         gggggg    gggggg",
      "         ggwwww    ggwwww",
    ];
    const palette = {
      k: "#17202c",
      o: "#ef8b58",
      y: "#ffe798",
      l: this.won ? "#fff8a4" : "#a3efbe",
      g: this.won ? "#f1a546" : ["#39b899", "#99bf52", "#a889eb"][this.slot],
      v: this.won ? "#dc673b" : ["#236676", "#547853", "#665098"][this.slot],
      w: "#fffce3",
    };
    const size = this.won ? 7 : resting ? 5 : 6;
    glow(208, 258, 150, this.won ? "#ffb34166" : "#58ffc833");
    for (const outline of [true, false])
      rows.forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel === " ") return;
          const a = 197 + (x - 17) * size,
            b = 337 + (y - 22) * size;
          if (outline) box(a - 3, b - 3, size + 6, size + 6, ink);
          else
            box(
              a,
              b,
              size,
              size,
              resting && y >= 7 && y <= 9 && x >= 19 && x <= 22
                ? y === 9
                  ? ink
                  : palette.g
                : palette[pixel],
            );
        }),
      );

    panel(42, 109, 230, 60, "#081c2add", "#356275");
    label(this.pet + "   Lv. " + (s.wins + 1), 57, 136, 17, white);
    label(s.hp + " / " + maxHP(s.wins) + " HP", 255, 136, 15, ice, "right");
    box(57, 148, 199, 7, "#2f4553");
    box(57, 148, Math.round((199 * s.hp) / maxHP(s.wins)), 7, s.hp < 4 ? "#ff9678" : "#55ddb0");
    if (resting) label("z   Z", 287, 236, 24, white);
    if (this.won) for (let i = 0; i < 5; i++) label("✦", 95 + i * 53, 205 - (i % 2) * 23, 23, gold);
    const ability =
      s.wins >= 6
        ? "Frost Guard   •   Sun Orb +3"
        : s.wins >= 3
          ? "Frost Guard   •   First miss blocked"
          : "Frost Guard in " + (3 - s.wins) + " wins";
    box(36, 345, 340, 31, "#081c2add");
    label(this.local ? ability : "Session only · Saves unavailable", 206, 366, 16, ice, "center");
    panel(425, 107, 497, 258, "#091c2ae8", "#3c6070");
    const feedback = this.won
      ? s.wins === 3
        ? "Frost Guard unlocked!"
        : s.wins === 6
          ? "Sun Orb unlocked!"
          : this.pet + " grew stronger!"
      : this.note;
    const guide = s.misses >= 2 || this.won;
    if (q.food) {
      label(feedback || "Split the crystals for a warm brew", 674, 149, 20, gold, "center");
      const flask = (x, name, count, rate, need, color) => {
        const value = count * rate;
        label(name + "  ·  " + need + " needed", x, 195, 19, color, "center");
        for (let j = 0; j < count; j++) {
          const step = Math.min(32, 184 / count);
          const px = x + (j - (count - 1) / 2) * step;
          glow(px, 241, 26, color + "44");
          disk(px, 241, Math.min(13, step * 0.45), color);
          disk(px - 3, 237, 2.5, white);
        }
        label(rate + " " + name.toLowerCase() + " per crystal", x, 292, 17, white, "center");
        if (guide) label(value + " / " + need, x, 332, 22, color, "center");
      };
      flask(558, "Sap", width, q.heal, q.food, "#6befc3");
      flask(794, "Heat", height, q.heat, q.fire, gold);
      if (!guide) label("Use every crystal. Make enough of both.", 674, 334, 16, ice, "center");
    } else {
      label(feedback || "Make a glowing rectangle", 674, 143, 20, gold, "center");
      const unit = Math.min(30, Math.floor(136 / height), Math.floor(400 / width));
      for (let a = 0; a < width; a++)
        for (let b = 0; b < height; b++) {
          const x = 674 + (a - (width - 1) / 2) * unit,
            y = 223 + (b - (height - 1) / 2) * unit;
          const r = Math.floor(unit * 0.31);
          if (a < q.frost || b < q.fog) {
            box(x - r, y - r, 2 * r, 2 * r, "#5985a1");
            continue;
          }
          glow(x, y, unit * 0.82, this.won ? "#ffbf25c9" : "#ffb32d66");
          box(x - r, y - r, 2 * r, 2 * r, "#ff9648");
          box(x - r + 1, y - r + 1, 2 * r - 2, 2 * r - 2, gold);
          box(x - 1, y - r + 1, 2, 2 * r - 2, "#fffec4");
        }
      label(
        q.frost
          ? "Ice blocks " +
              q.frost +
              (q.frost === 1 ? " column" : " columns") +
              (q.fog ? " and " + q.fog + (q.fog === 1 ? " row" : " rows") : "")
          : "Every lantern needs a spot in the grove",
        674,
        317,
        17,
        ice,
        "center",
      );
      label(
        guide ? lit + " / " + q.target + " lit" : "Only golden lanterns count",
        674,
        345,
        18,
        gold,
        "center",
      );
    }
    box(0, 383, 960, 157, "#0b182a");
    box(0, 383, 960, 2, "#345063");
    const key = (x, t) => {
      panel(x, 414, 69, 62, "#1c354a", "#476681");
      label(t, x + 34, 455, 33, white, "center");
    };
    if (!this.won) {
      key(45, "←");
      key(578, "→");

      label((q.food ? "Green  " : "Width  ") + width, 143, 429, 19, ice);
      label((q.food ? "Gold  " : "Rows  ") + height, 546, 429, 19, gold, "right");
      const spacing = 404 / q.budget;
      for (let i = 0; i < q.budget; i++) {
        c.save();
        c.translate(143 + (i + 0.5) * spacing, 458);
        c.rotate(Math.PI / 4);
        const r = Math.min(11, Math.floor(spacing / 3));
        box(-r, -r, r * 2, r * 2, i < width ? "#4ed9c2" : gold);
        box(1 - r, 1 - r, 2 * r - 2, 4, "#ffffff77");
        c.restore();
      }
      label(
        "←  Move one crystal  →     ·     " + q.budget + " crystals",
        346,
        509,
        16,
        "#a3bdcf",
        "center",
      );
    } else {
      label(
        q.food ? q.food + " sap   +   " + q.fire + " heat" : lit + " lanterns lit",
        346,
        447,
        28,
        gold,
        "center",
      );
      label(
        s.wins === 3
          ? "Your shield blocks the first miss each trip"
          : s.wins === 6
            ? "The Sun Orb adds 3 HP to each heal"
            : "Keep exploring to grow stronger",
        346,
        489,
        17,
        ice,
        "center",
      );
    }
    panel(698, 413, 223, 64, this.won ? "#70dfbc" : gold, "#ffedb6");
    label(this.won ? "Explore  ›" : q.food ? "Brew" : "Light", 810, 453, 24, ink, "center");
    label("SPACE  /  TAP", 810, 509, 14, "#a3bdcf", "center");
    this.surface.refresh();
  }
};
