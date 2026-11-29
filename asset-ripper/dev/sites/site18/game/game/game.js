fetch("data/level.json").then((r) => r.json()).then((j) => { window.levelName = j.name; document.title = "Frame Game · " + j.name; });
