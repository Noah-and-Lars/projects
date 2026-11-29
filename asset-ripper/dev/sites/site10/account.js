// Loads its helper from its own folder, the way many sites do (document.currentScript.src + "helper.js")
(function () { var me = document.currentScript.src, base = me.replace(/account\.js(\?.*)?$/, '');
  var s = document.createElement('script'); s.src = base + 'helper.js?v=1'; document.head.appendChild(s); })();
window.Account = { ready: function () { return new Promise(function (r) { setTimeout(r, 300); }); } };
