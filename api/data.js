// 내 기록 불러오기·저장. 사번 토큰이 있어야 하고, 자기 사번 데이터만 다룬다.
import { verify } from '../lib/token.js';
import { load, save } from '../lib/store.js';

const MAX = 300_000; // 한 사람 데이터 상한(바이트)

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const KINDS = { a: 1, p: 1 }, REPS = { none: 1, w: 1, w2: 1, m: 1 };

function sanitize(body) {
  const clients = [...new Set((Array.isArray(body.clients) ? body.clients : []).map((c) => clean(c, 60)).filter(Boolean))].slice(0, 2000);
  const events = (Array.isArray(body.events) ? body.events : []).filter((e) => e && KINDS[e.kind] && /^\d{4}-\d{2}-\d{2}$/.test(e.date)).slice(0, 5000).map((e) => ({
    id: clean(e.id, 40), date: e.date, client: clean(e.client, 60), kind: e.kind,
    time: /^\d{2}:\d{2}$/.test(e.time) ? e.time : '', what: clean(e.what, 30),
    rep: REPS[e.rep] ? e.rep : 'none', memo: clean(e.memo, 500),
  }));
  return { clients, events };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 됩니다' });
  const body = req.body || {};
  const me = verify(body.token);
  if (!me) return res.status(401).json({ error: '다시 연결해 주세요' });
  try {
    if (body.action === 'get') return res.json(await load(me.emp));
    if (body.action === 'set') {
      const state = sanitize(body);
      if (JSON.stringify(state).length > MAX) return res.status(413).json({ error: '데이터가 너무 큽니다' });
      await save(me.emp, state);
      return res.json({ ok: true });
    }
    return res.status(400).json({ error: '알 수 없는 요청' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
