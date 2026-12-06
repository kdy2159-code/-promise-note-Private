// 사번별 기록 저장소: Upstash Redis(REST). Vercel 마켓플레이스에서 Upstash를 연결하면
// KV_REST_API_URL / KV_REST_API_TOKEN (또는 UPSTASH_REDIS_REST_URL / _TOKEN)이 자동으로 들어온다.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function cmd(args) {
  if (!URL_ || !TOK) throw new Error('저장소(Upstash Redis)가 연결되지 않았습니다');
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

const key = (emp) => 'pn:v1:' + emp;

export async function load(emp) {
  const v = await cmd(['GET', key(emp)]);
  return v ? JSON.parse(v) : { clients: [], events: [] };
}

export async function save(emp, state) {
  await cmd(['SET', key(emp), JSON.stringify(state)]);
}
