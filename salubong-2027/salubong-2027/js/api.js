// Talks to server.js. If there is no server (index.html opened directly),
// wishes are kept in this browser instead.
const REVEAL_AT_MS = Date.parse('2027-12-31T16:00:00Z');
const REVEAL_LABEL = 'January 1, 2028 · 12:00 AM (Philippine Time)';
const SAMPLE_ID = '00000000-0000-4000-8000-202700000001';
const SAMPLE_CODE = 'DEMO-OPEN-2027';

const API = (() => {
  const KEY = 'salubong_2027_bottles';
  let offset = 0;
  let online = false;
  let memory = [];

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || memory; } catch { return memory; } };
  const save = (list) => { memory = list; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage blocked */ } };

  async function call(path, body) {
    const res = await fetch(path, body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }

  const ready = (async () => {
    if (location.protocol === 'file:') return;
    try {
      const { server_now } = await call('api/time');
      offset = Date.parse(server_now) - Date.now();
      online = !Number.isNaN(offset);
      if (!online) offset = 0;
    } catch { /* no server: browser-only mode */ }
  })();

  const now = () => Date.now() + offset;
  const revealed = () => now() >= REVEAL_AT_MS;
  const samples = [['Alyssa', 'blue'], ['Raven', 'purple'], ['Miguel', 'gold'], ['Mika', 'green'], ['Paolo', 'red'], ['Tala', 'blue']]
    .map(([display_name, bottle_color], i) => ({ id: `00000000-0000-4000-8000-00000000010${i + 1}`,
      display_name, bottle_color, submitted_at: '2026-12-30T16:00:00Z' }));

  const slice = (list, page, size) => list.slice((page - 1) * size, page * size);

  return {
    ready, now, revealed,
    isOnline: () => online,

    async seal(input) {
      if (online) return call('api/wishes', input);
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const random = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => abc[b % 32]);
      const code = 'SLB-' + random.join('').match(/.{4}/g).join('-');
      const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      const id = hex.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
      const bottle = { ...input, id, access_code: code, submitted_at: new Date().toISOString() };
      save([bottle, ...load()]);
      return bottle;
    },

    async bottles(page, size) {
      if (online) return call(`api/bottles?page=${page}&pageSize=${size}`);
      const list = [...load().filter((b) => b.show_name_publicly), ...samples]
        .map(({ id, display_name, bottle_color, submitted_at }) =>
          ({ id, display_name, bottle_color, submitted_at, is_revealed: revealed() }));
      return { bottles: slice(list, page, size), total: list.length, is_revealed: revealed() };
    },

    async wishes() {
      if (online) return (await call('api/wishes?pageSize=48')).wishes;
      if (!revealed()) return [];
      return load().filter((b) => b.share_wish_after_reveal)
        .map((b) => ({ ...b, display_name: b.show_name_publicly ? b.display_name : 'Anonymous' }));
    },

    async open(bottleId, accessCode) {
      const id = bottleId.trim();
      const code = accessCode.trim().toUpperCase();
      if (!id || !code) throw new Error('Please enter both your Bottle ID and private access code.');
      if (online) return call('api/open', { bottle_id: id, access_code: code });
      if (id === SAMPLE_ID && code === SAMPLE_CODE) {
        return { display_name: 'Cebro', bottle_color: 'gold', submitted_at: '2026-12-30T16:00:00Z', sample: true,
          wish_text: 'May 2027 bring courage for every leap, laughter with the people I love, steady growth in my craft, and bright lanterns waiting at the end of every chapter.' };
      }
      const bottle = load().find((b) => b.id === id && b.access_code === code);
      if (!bottle) throw new Error('No matching bottle found for that ID and access code.');
      if (!revealed()) throw new Error('This bottle is still sealed. It unlocks on January 1, 2028 at 12:00 AM Philippine Time.');
      return bottle;
    },
  };
})();
