// A tiny game loader: fetch the level, load the atlas, then start. Only ready once everything has arrived.
(async () => {
  const st = document.getElementById('status');
  try {
    if (navigator.getGamepads) navigator.getGamepads(); // throws if the frame isn't allowed gamepads
    const level = await (await fetch('data/level.json')).json();
    const img = new Image(); img.src = 'atlas.png';
    await img.decode();
    const ctx = document.getElementById('c').getContext('2d');
    ctx.drawImage(img, 0, 0, 320, 200);
    st.textContent = 'ready: ' + level.name;
    window.gameOk = level.name === 'Level One' && img.naturalWidth === 16;
    parent.postMessage('game-ready', '*');
  } catch (e) { st.textContent = 'failed: ' + e.message; }
})();
