"use strict";
/* The site report checker. This is the keyword version of my Python tool, with a made-up house build to try it on. */
(function () {
  const $ = id => document.getElementById(id);

  const STAGES = [
    ["Groundwork", "Foundations dug and concrete poured.\nThe skip arrived late, so clearing took an extra day.\nNo accidents this week."],
    ["Walls", "Ground floor walls are up to the window sills.\nThe engineer asked for deeper lintels, which were not in the quote.\nA loose cable was found by the mixer and taped down."],
    ["First floor", "Joists fitted and the first floor boarded.\nThe steel beam did not arrive on Tuesday.\nWe are now two days behind schedule."],
    ["Roof timbers", "Roof timbers lifted into place on Monday.\nHandrail missing on the top scaffold lift, now replaced.\nThe roofers are booked for next week."],
    ["Roof tiles", "Front slope tiled and the chimney finished.\nTiles for the rear slope moved to Friday.\nThe client approved a variation for a wider roof window."],
    ["Windows", "All windows fitted and sealed.\nOne pane was cracked and has been reordered at our cost.\nThe house is now watertight."],
    ["Plaster", "Plastering finished upstairs.\nStill waiting for the electrician to sign off the kitchen.\nScaffold comes down on Thursday."],
    ["Handover", "Painting finished and the site cleared.\nFinal checks passed.\nKeys handed to the client."],
  ];
  const MISSED = "One of the labourers cut his hand and needed two stitches.";
  const COLOURS = { "delay": "#f5bf26", "extra cost": "#86c9e2", "safety": "#f58a6c" };
  const NAMES = { "delay": "Delay", "extra cost": "Extra cost", "safety": "Safety" };

  /* Finding problems */
  const RULES = {
    "delay": [
      /\bdelay(?:s|ed|ing)?\b/gi,
      /\blate\b/gi,
      /\bbehind (?:schedule|programme)\b/gi,
      /\bpostponed?\b/gi,
      /\bpushed back\b/gi,
      /\brescheduled\b/gi,
      /\bmoved (?:from \w+ )?to (?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gi,
      /\bmoved (?:from \w+ )?to next week\b/gi,
      /\b(?:did not|didn't) (?:arrive|turn up|show up)\b/gi,
      /\bwaiting (?:for|on)\b/gi,
      /\bon hold\b/gi,
      /\blost (?:a|one|two|three|half a) days?\b/gi,
    ],
    "extra cost": [
      /\b(?:extra|additional) (?:costs?|charges?|work|materials?|labour)\b/gi,
      /\bnot (?:in|included in|part of) the (?:quote|contract|price)\b/gi,
      /\bover budget\b/gi,
      /\bvariations?\b/gi,
      /\boverspen[dt]\b/gi,
      /\bprice (?:increase|rise|went up)\b/gi,
      /\bcosts? (?:more|increased|went up)\b/gi,
      /\bre-?order(?:ed)?\b/gi,
    ],
    "safety": [
      /\baccidents?\b/gi,
      /\binjur(?:y|ies|ed)\b/gi,
      /\bnear miss(?:es)?\b/gi,
      /\bunsafe\b/gi,
      /\bhazards?\b/gi,
      /\btrip(?:ped)?\b/gi,
      /\bloose (?:scaffold\w*|boards?|cables?|handrails?)\b/gi,
      /\b(?:board|cable|handrail|guard ?rail)s? (?:was |were |found )*(?:loose|missing|damaged)\b/gi,
      /\b(?:without|no|not wearing) (?:an? |his |her |their )?(?:hard hats?|helmets?|gloves|goggles|harness(?:es)?|ppe)\b/gi,
      /\basbestos\b/gi,
      /\bfirst aid\b/gi,
    ],
  };
  /* "No accidents" is good news, so look at the words just before a match. */
  const GOOD_NEWS = /\b(?:no|not|without|zero|never|wasn't|weren't)(?: \w+)?\s*$/i;
  const SHORT = new Set(["approx", "e.g", "i.e", "etc", "mr", "mrs", "ms", "dr", "st", "rd", "ltd", "vs", "min", "max"]);

  function check(sentence) {
    const found = [];
    for (const label in RULES) {
      search: for (const rule of RULES[label]) {
        for (const match of sentence.matchAll(rule)) {
          if (!GOOD_NEWS.test(sentence.slice(0, match.index))) { found.push({ label, words: match[0] }); break search; }
        }
      }
    }
    return found;
  }

  function isShortForm(before, after) {
    const last = before.trim().split(/\s+/).pop().toLowerCase().replace(/^[("']+/, "");
    return last === "no" ? /^\d/.test(after) : SHORT.has(last);
  }

  /* Returns the sentences in a report and where each one starts. */
  function split(report) {
    const sentences = [];
    let at = 0;
    for (const line of report.split("\n")) {
      const bullet = line.match(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/), body = bullet ? bullet[0].length : 0;
      const add = (from, to) => {
        const raw = line.slice(from, to), text = raw.trim();
        if (text) sentences.push({ text, start: at + from + raw.indexOf(text) });
      };
      if (line.trim() && !line.trim().endsWith(":")) {
        let from = body;
        for (const end of line.slice(body).matchAll(/[.!?]+["')\]]*\s+(?=["'(\[]?[A-Z0-9£])/g)) {
          const stop = body + end.index, next = stop + end[0].length;
          if (isShortForm(line.slice(from, stop), line.slice(next))) continue;
          add(from, next);
          from = next;
        }
        add(from, line.length);
      }
      at += line.length + 1;
    }
    return sentences;
  }

  const examine = report => split(report).map(s => ({ ...s, found: check(s.text) })).filter(s => s.found.length);
  window.SiteChecker = { split, check };

  /* Drawings */
  const SIGNS = {
    "delay": '<path class="shape" d="M16 3.5 30 28.5H2Z"/><path class="mark" d="M16 12.5V20l4.5 3"/>',
    "extra cost": '<circle class="shape" cx="16" cy="16" r="13.5"/><path class="mark" d="M20.5 11.5c-.6-2.2-2.3-3-3.9-3-2.3 0-3.7 1.6-3.7 3.9 0 3.2 1.5 4.1 1.5 6.9 0 2-.9 3.2-2.2 4.2h8.7M11.3 17h6.7"/>',
    "safety": '<path class="shape" d="M16 1.5 30.5 16 16 30.5 1.5 16Z"/><path class="mark" d="M16 8.5v9.5M16 22.6v.2"/>',
  };

  function svg(viewBox, className, content) {
    const picture = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    picture.setAttribute("viewBox", viewBox);
    picture.setAttribute("class", className);
    picture.setAttribute("aria-hidden", "true");
    picture.innerHTML = content;
    return picture;
  }

  const sign = name => svg("0 0 32 32", "sign", SIGNS[name]);

  // A street with one house being built. done goes from 0 (bare ground) to 1 (finished).
  function house(done) {
    const box = (x, y, w, h, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`;
    const shape = (points, fill, more = "") => `<polygon points="${points}" fill="${fill}" ${more}/>`;
    const line = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`;
    const FAR = "#2c5f52", FARTHER = "#275649", DARK = "#163a32", WALL = "#e4efe9", SHADE = "#bfd5cb", ROOF = "#8fb3a4", YELLOW = "#f5bf26";
    const neighbour = x => shape(`${x - 10},136 ${x + 80},66 ${x + 170},136`, FARTHER) + box(x + 118, 62, 20, 50, FARTHER) + box(x, 136, 160, 144, FAR)
      + [[24, 158], [100, 158], [24, 220]].map(([dx, y]) => box(x + dx, y, 36, 38, DARK)).join("") + box(x + 102, 216, 34, 64, DARK);

    let art = `<circle cx="432" cy="64" r="56" fill="${YELLOW}"/>` + neighbour(18) + neighbour(462);

    if (done > 0) art += box(212, 272, 216, 8, SHADE);
    if (done >= 0.1) art += box(220, 206, 200, 66, WALL) + box(220, 206, 200, 6, SHADE);
    if (done >= 0.3) art += box(220, 132, 200, 74, WALL) + box(220, 206, 200, 6, SHADE);
    if (done >= 0.1) {
      const glass = done >= 0.7 ? (done >= 1 ? YELLOW : "#86c9e2") : DARK;
      art += box(242, 224, 52, 34, glass) + box(356, 220, 38, 52, done >= 0.85 ? "#1f4b41" : DARK);
      if (done >= 0.3) art += box(242, 150, 44, 38, glass) + box(354, 150, 44, 38, glass);
      if (done >= 0.7) art += `<g stroke="${WALL}" stroke-width="4">${line(268, 224, 268, 258)}${done >= 0.3 ? line(264, 150, 264, 188) + line(376, 150, 376, 188) : ""}</g>`;
    }
    if (done >= 0.45 && done < 0.6) {
      art += `<g stroke="${WALL}" stroke-width="5" fill="none"><path d="M206 132 320 48 434 132Z"/>${[250, 285, 320, 355, 390].map(x => line(x, 132, x, 48 + Math.abs(x - 320) * 0.737)).join("")}</g>`;
    }
    if (done >= 0.6) {
      art += box(372, 52, 22, 54, SHADE) + shape("204,132 320,46 436,132", ROOF);
      art += shape("298,114 298,92 320,76 342,92 342,114", WALL) + box(309, 94, 22, 20, done >= 0.7 ? (done >= 1 ? YELLOW : "#86c9e2") : DARK);
    }
    if (done > 0 && done < 0.95) {
      const top = done >= 0.45 ? 84 : done >= 0.3 ? 128 : 196;
      const decks = [206, 132, 88].filter(y => y > top);
      art += `<g stroke="#fff" stroke-width="3">${[200, 272, 368, 440].map(x => line(x, top, x, 280)).join("")}${decks.map(y => line(200, y - 20, 440, y - 20)).join("")}</g>`;
      art += decks.map(y => box(192, y, 256, 7, YELLOW)).join("");
      const deck = decks.at(-1);
      if (deck) {   // someone at work on the highest deck
        art += box(219, deck - 25, 15, 25, "#f58a6c") + box(219, deck - 17, 15, 4, "#fff") + `<circle cx="226.5" cy="${deck - 31}" r="6" fill="${SHADE}"/><path d="M218 ${deck - 33}a8.5 8.5 0 0 1 17 0Z" fill="#fff"/>`;
      }
    }
    if (done >= 0.95) art += `<circle cx="206" cy="262" r="16" fill="${ROOF}"/><circle cx="436" cy="258" r="20" fill="${ROOF}"/>`;
    return svg("0 0 640 280", "house", art);
  }

  /* The page */
  const make = (tag, className, ...inside) => { const el = document.createElement(tag); el.className = className; el.append(...inside); return el; };
  const reports = STAGES.map(stage => stage[1]), box = $("site-report");
  let now = 3;

  const buttons = STAGES.map(([name], i) => {
    const button = make("button", "stage-pick", make("span", "bricks"), make("span", "stage-name", name));
    button.type = "button";
    button.addEventListener("click", () => { now = i; show(); });
    return button;
  });
  $("site-stages").append(...buttons);

  function drawBricks(i) {
    const labels = examine(reports[i]).flatMap(s => s.found.map(f => f.label));
    buttons[i].querySelector(".bricks").replaceChildren(...labels.map(label => {
      const brick = make("span", "brick", sign(label));
      brick.style.setProperty("--c", COLOURS[label]);
      return brick;
    }));
    buttons[i].setAttribute("aria-label", `${STAGES[i][0]}, ${labels.length === 1 ? "1 problem" : labels.length + " problems"}`);
  }

  function mark() {
    const text = box.value, problems = examine(text), marks = $("site-marks");
    marks.replaceChildren();
    let at = 0;
    for (const { text: sentence, start, found } of problems) {
      const pen = make("mark", "", sentence), colours = found.map(f => COLOURS[f.label]);
      pen.style.background = colours.length === 1 ? colours[0]
        : `linear-gradient(${colours.map((c, i) => `${c} ${i / colours.length * 100}% ${(i + 1) / colours.length * 100}%`).join(",")})`;
      marks.append(text.slice(at, start), pen);
      at = start + sentence.length;
    }
    marks.append(text.slice(at) + "\n");

    const items = problems.flatMap(s => s.found.map(f => {
      const item = make("li", "", sign(f.label), make("p", "", make("b", "", NAMES[f.label]), `It found “${f.words}”.`));
      item.style.setProperty("--c", COLOURS[f.label]);
      return item;
    }));
    $("site-found").replaceChildren(...items);
    $("site-count").textContent = items.length === 0 ? "No problems found" : items.length === 1 ? "1 problem found" : `${items.length} problems found`;
    $("site-missed").hidden = !text.includes(MISSED);
    $("site-try").disabled = text.includes(MISSED);
    reports[now] = text;
    drawBricks(now);
  }

  function show() {
    box.value = reports[now];
    $("site-stage").textContent = STAGES[now][0];
    $("site-house").replaceChildren(house([.07, .14, .36, .5, .64, .72, .88, 1][now]));
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === now));
    mark();
    /* On a phone, bring the chosen stage into view. */
    const row = $("site-stages"), pick = buttons[now].getBoundingClientRect(), view = row.getBoundingClientRect();
    row.scrollLeft += pick.left + pick.width / 2 - view.left - view.width / 2;
  }

  box.addEventListener("input", mark);
  $("site-try").addEventListener("click", () => { box.value = box.value.trimEnd() + "\n" + MISSED; mark(); });
  STAGES.forEach((_, i) => drawBricks(i));
  show();
})();
