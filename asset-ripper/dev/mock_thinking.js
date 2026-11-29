// Mimics Claude's preserved-thinking check: each thinking block's signature covers system + tool names + every earlier message.
const crypto = require('crypto');
const sig = (body, prefix) => crypto.createHash('sha256').update(JSON.stringify({ s: body.system, t: (body.tools || []).map((t) => t.name).sort(), p: prefix })).digest('hex');
const strip = (m) => JSON.parse(JSON.stringify(m, (k, v) => (k === 'cache_control' ? undefined : v)));
exports.newSig = (body) => sig(body, strip(body.messages));
// returns null if fine, or the error text the real API would give
exports.check = (body, stats) => {
  const msgs = strip(body.messages);
  for (let i = 0; i < msgs.length; i++) {
    if (msgs[i].role !== 'assistant' || !Array.isArray(msgs[i].content)) continue;
    msgs[i].content.forEach((b, j) => {
      if (b.type !== 'thinking') return;
      stats.checked++;
      if (b.signature !== sig(body, msgs.slice(0, i))) { stats.bad++; stats.lastBad = 'messages.' + i + '.content.' + j; }
    });
  }
  return stats.bad ? 'messages: Invalid `signature` in `thinking` block. The block is bound to a different conversation. (' + stats.lastBad + ')' : null;
};
