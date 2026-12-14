// Everything the video claims. Each line must match the claims list (with sources) in README.md.
// Researched 14 Dec 2026. RE-CHECK ON POSTING DAY.
export const HEADLINE = {
  kicker: 'DECEMBER 2026',
  title: ["AUSTRALIA'S", 'CYBER ATTACK WAVE'],
  count: 25, plus: true,                        // "more than 25" (industry trackers, first ten days of December)
  unit: ['ORGANISATIONS HIT', 'IN 10 DAYS'],
  source: 'COUNT: INDUSTRY TRACKERS',
};
// date = day of December it was made public, city = head office (see CITIES in map.js)
export const ATTACKS = [
  { date: 4, org: 'WOOLWORTHS', city: 'Sydney', icon: 'cart', line: '~14 MILLION RECORDS', sub: 'CUSTOMER DETAILS ACCESSED' },
  { date: 4, org: 'MONASH IVF', city: 'Melbourne', icon: 'cross', line: 'PATIENT DATA COPIED', sub: 'HACKERS DEMANDED PAYMENT' },
  { date: 4, org: 'REGIS HEALTHCARE', city: 'Melbourne', icon: 'home', line: 'STAFF + RESIDENT DATA', sub: 'AGED CARE · CARE NOT AFFECTED' },
  { date: 8, org: 'AUSTRALIA POST', city: 'Melbourne', icon: 'envelope', line: '~5 MILLION CUSTOMERS', sub: 'PLUS STAFF RECORDS' },
  { date: 8, org: 'WOOLWORTHS', city: 'Sydney', icon: 'cart', line: 'HIT AGAIN', sub: 'ONLINE SHOPPING SHUT' },
  { date: 9, org: 'NAB', city: 'Melbourne', icon: 'bank', line: 'APP DOWN FOR HOURS', sub: 'FAKE-TRAFFIC FLOOD · NO DATA TAKEN', zoomHere: true },
  { date: 10, org: 'BUNNINGS', city: 'Melbourne', icon: 'hammer', line: '~70,000 RECORDS', sub: 'CUSTOMERS AND SUPPLIERS' },
  { date: 10, org: 'QLD JUSTICE DEPT', city: 'Brisbane', icon: 'scales', line: 'PHISHING + HUMAN ERROR', sub: 'SAYS THE STATE GOVERNMENT' },
  { date: 10, org: "ATTORNEY-GENERAL'S DEPT", city: 'Canberra', icon: 'scales', line: 'REGISTER ACCESSED', sub: 'PRACTITIONERS’ CONTACT DETAILS' },
  { date: 11, org: 'DAVID JONES', city: 'Sydney', icon: 'bag', line: 'CUSTOMER SYSTEM BREACHED', sub: 'REWARD VOUCHERS PAUSED' },
  { date: 11, org: 'REGIONAL AUSTRALIA BANK', city: 'Armidale', icon: 'bank', line: 'CUSTOMER DETAILS', sub: 'MAY HAVE BEEN ACCESSED' },
];
export const RULER = { from: 1, to: 11, label: 'DECEMBER · DAY MADE PUBLIC' };
export const HOW = [
  { tab: 'FAKE EMAIL', kind: 'phishing', title: ['THE FAKE', 'MESSAGE'], say: ['Tricks staff into handing over', 'a password. Queensland blamed', 'phishing and human error.'] },
  { tab: 'OLD SOFTWARE', kind: 'unpatched', title: ['THE UNFIXED', 'HOLE'], say: ['A known flaw, a fix available,', 'not installed yet. ASD warned of', 'one being used right now.'] },
  { tab: 'FLOOD', kind: 'flood', title: ['THE FLOOD OF', 'FAKE TRAFFIC'], say: ['So many fake visits the app', 'stops answering. NAB: no data', 'was taken.'] },
  { tab: 'RANSOM', kind: 'extortion', title: ['STEAL, THEN', 'DEMAND MONEY'], say: ['Copy the data, then threaten', 'to publish it. Monash IVF', 'got a demand like this.'] },
];
export const TODO = [
  { head: ['WATCH FOR SCAMS'], note: 'Calls, texts, emails using your details' },
  { head: ['TURN ON 2-STEP LOG-IN'], note: 'A code on your phone as well' },
  { head: ['ONE PASSWORD PER SITE'], note: 'Change any you have reused' },
  { head: ['CHECK IF YOU WERE HIT'], note: 'Use the company’s own site, not links' },
];
export const OUTRO = { ask: ['WERE YOU CAUGHT', 'IN ONE?'] };
