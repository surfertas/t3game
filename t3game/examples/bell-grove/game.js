/* global Phaser */
globalThis.GameScene = class GameScene extends Phaser.Scene {
  create() {
    this.surface = this.textures.createCanvas("grove", 960, 540);
    this.add.image(0, 0, "grove").setOrigin(0);
    this.input.keyboard.on("keydown", ({ code }) => {
      if (code === "ArrowLeft") this.move(-1);
      if (code === "ArrowRight") this.move(1);
      if (code === "Space" || code === "Enter") this.cast();
      if (code === "KeyR") this.reset();
    });
    this.input.on("pointerdown", ({ x, y }) => {
      if (x > 854 && y < 83) this.reset();
      if (y < 403 || y > 486) return;
      if (x > 697 && x < 930) this.cast();
      if (x > 565 && x < 667) this.move(1);
      if (x > 35 && x < 127) this.move(-1);
    });
    this.reset();
  }

  reset() {
    this.power = 3;
    this.won = false;
    this.note = "";
    this.draw();
    this.registry.set("phase", "ready");
  }

  move(delta) {
    if (this.won) return;
    this.power = Phaser.Math.Clamp(this.power + delta, 1, 11);
    this.note = "";
    this.draw();
  }

  cast() {
    if (this.won) return this.reset();
    const total = this.power * (12 - this.power);
    this.won = total >= 35;
    this.note = this.won ? "Pip evolved!  +10 HP" : 35 - total + " more needed. Try a new shape.";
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
    label("Light at least 35 lanterns in one cast.", 276, 52, 20, ice);
    panel(854, 21, 72, 46, "#102639", "#36516a");
    label("Reset", 890, 50, 15, ice, "center");

    const width = this.power,
      height = 12 - width,
      total = width * height;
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
      g: this.won ? "#f1a546" : "#39b899",
      v: this.won ? "#dc673b" : "#236676",
      w: "#fffce3",
    };
    const size = this.won ? 7 : 6;
    glow(208, 258, 150, this.won ? "#ffb34166" : "#58ffc833");
    for (const outline of [true, false])
      rows.forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel === " ") return;
          const a = 197 + (x - 17) * size,
            b = 337 + (y - 22) * size;
          if (outline) box(a - 3, b - 3, size + 6, size + 6, ink);
          else box(a, b, size, size, palette[pixel]);
        }),
      );
    panel(42, 112, 219, 50, "#081c2add", "#356275");
    label(this.won ? "Pip   Lv. 2" : "Pip   Lv. 1", 57, 142, 16, white);
    label(this.won ? "60 HP" : "50 HP", 244, 142, 15, ice, "right");
    box(57, 149, 187, 5, "#55ddb0");
    if (this.won) for (let i = 0; i < 5; i++) label("✦", 95 + i * 53, 205 - (i % 2) * 23, 23, gold);
    panel(440, 107, 482, 258, "#091c2acc", "#3c6070");
    label(this.note || "Lantern forecast", 681, 140, 19, this.note ? gold : ice, "center");
    const unit = Math.min(30, Math.floor(160 / height), Math.floor(400 / width));
    for (let a = 0; a < width; a++)
      for (let b = 0; b < height; b++) {
        const x = 681 + (a - (width - 1) / 2) * unit,
          y = 229 + (b - (height - 1) / 2) * unit;
        const r = Math.floor(unit * 0.29);
        glow(x, y, unit * 0.82, this.won ? "#ffbf25c9" : "#ffb32d66");
        box(x - r / 2, y - r - 3, r, 3, "#c18241");
        box(x - r, y - r, 2 * r, r * 2, "#ff9648");
        box(x - r + 1, y - r + 1, 2 * r - 2, 2 * r - 2, gold);
        box(x - 1, y - r + 1, 3, 2 * r - 2, "#fffec4");
        box(x - r / 2, y + r, r, 2, "#ae623e");
      }
    label(width + " × " + height + " = " + total, 681, 347, 27, gold, "center");
    box(0, 383, 960, 157, "#0b182a");
    box(0, 383, 960, 2, "#345063");
    const key = (x, t) => {
      panel(x, 414, 69, 62, "#1c354a", "#476681");
      label(t, x + 34, 455, 33, white, "center");
    };
    key(45, "←");
    key(578, "→");
    label("Width  " + width, 143, 429, 19, ice);
    label("Rows  " + height, 546, 429, 19, gold, "right");
    for (let i = 0; i < 12; i++) {
      c.save();
      c.translate(156 + i * 34.2, 458);
      c.rotate(Math.PI / 4);
      box(-9, -9, 18, 18, i < width ? "#4ed9c2" : gold);
      box(-7, -7, 14, 4, "#ffffff77");
      c.restore();
    }
    panel(698, 413, 223, 64, this.won ? "#70dfbc" : gold, "#ffedb6");
    label(this.won ? "Play again" : "Cast", 810, 453, 24, ink, "center");
    label("Move a crystal between width and rows", 346, 509, 15, "#a3bdcf", "center");
    label("SPACE  /  TAP", 810, 509, 14, "#a3bdcf", "center");
    this.surface.refresh();
  }
};
