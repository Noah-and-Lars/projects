const absUrl = "http://localhost:8765/assets/abs.png"; const lazyModel = "models/hero.glb"; const s = "</script>";
fetch("assets/data.json").then(r => r.json()).then(j => { document.getElementById("out").textContent = j.msg; });
const a = new Audio("assets/sfx.wav"); window.audioSrc = a.src;
const im = new Image(); im.onload = () => window.absOk = im.naturalWidth; im.src = absUrl;
setTimeout(() => { const i = new Image(); i.src = "assets/late.png"; document.body.appendChild(i); }, 300);
window.genBlob = URL.createObjectURL(new Blob([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13])]));
window.promo = () => window.open("https://coolgames.example/play"); window.credits = "Made by https://studio.example/team";
window.brand2 = "Hosted on coolgames.gg"; window.objName = window.location.href ? "x" : "y";
window.welcome = "Welcome to Retro Bowl!"; window.saveKey = "Retro Bowl";
