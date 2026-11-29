(function () { fetch(CONFIG_FILENAME).then(function (r) { return r.json(); }).then(function () { return fetch(SCENE_PATH); }).then(function () { return fetch("files/assets/101/1/hero.png"); }); })();
