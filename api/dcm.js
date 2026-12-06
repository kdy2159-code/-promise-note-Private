// 영업관리시스템(Bear Family) 연결: 로그인 → 내거래처 조회 → 로그아웃.
// ID·비밀번호는 이 요청 안에서 로그인에만 쓰고 저장·기록하지 않는다.
import crypto from 'node:crypto';
import { issue } from '../lib/token.js';

const BASE = 'https://sales.bearfamily.co.kr';
const COMPANY = '1200'; // (주)대웅제약
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function jar() {
  const c = new Map();
  return {
    take(res) {
      const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const s of list) { const [kv] = s.split(';'); const i = kv.indexOf('='); if (i > 0) c.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim()); }
    },
    header() { return [...c].map(([k, v]) => k + '=' + v).join('; '); },
  };
}

async function call(j, path, form, referer = '/loginForm.do') {
  const res = await fetch(BASE + path, {
    method: form ? 'POST' : 'GET',
    redirect: 'manual',
    headers: {
      'User-Agent': UA, Cookie: j.header(), Referer: BASE + referer,
      ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*; q=0.01' } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
    signal: AbortSignal.timeout(20000),
  });
  j.take(res);
  return res;
}

const json = async (res) => { try { return JSON.parse(await res.text()); } catch { return null; } };
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// 로그인 응답에서 사람 이름 찾기: 흔한 키를 먼저 보고, 없으면 '이름처럼 생긴' 한글 값을 가진 *nm/*name 키를 찾는다.
const HANGUL_NAME = /^[가-힣]{2,5}$/;
const NOT_PERSON = /(cust|comp|corp|dept|team|org|clnt|client|kunnr|biz|bu|br|office|grp|group|pos|job|rank|duty|role|type|auth|site|area)/i;
function pickName(vo) {
  const known = ['username', 'userName', 'usernm', 'userNm', 'USERNAME', 'USER_NM', 'name', 'empnm', 'empNm', 'EMP_NM', 'empname', 'empName', 'korname', 'korNm', 'nm', 'ename', 'sname'];
  for (const k of known) { const v = norm(vo[k]); if (HANGUL_NAME.test(v)) return v; }
  for (const [k, raw] of Object.entries(vo)) {
    const v = norm(raw);
    if (/(nm|name)$/i.test(k) && !NOT_PERSON.test(k) && HANGUL_NAME.test(v)) return v;
  }
  for (const k of known) { const v = norm(vo[k]); if (v && v.length <= 20 && !/@/.test(v)) return v; }
  return '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 됩니다' });
  const { action, id, pw } = req.body || {};
  if (action !== 'login') return res.status(400).json({ error: '알 수 없는 요청' });
  const email = norm(id), passwd = String(pw || '');
  if (!email || !passwd || email.length > 100 || passwd.length > 100) return res.status(400).json({ error: 'ID와 비밀번호를 입력해 주세요.' });

  const j = jar();
  try {
    await call(j, '/loginForm.do');
    let r = await json(await call(j, '/login.do', { email, passwd }));
    let code = r && r.responseCode;
    if (code === 'ERR_DUP') { // 다른 곳에 접속 중 → 그 화면을 끊고 이어서 로그인 (참고 사이트와 같은 동작)
      r = await json(await call(j, '/loginDup.do', { email, passwd }));
      code = r && r.responseCode;
    }
    if (code === 'PASS_ERR') return res.status(400).json({ error: 'ID 또는 비밀번호가 맞지 않아요.' });
    if (code !== 'OK') return res.status(502).json({ error: (r && r.msg) || '영업관리시스템에 로그인하지 못했어요.' });

    const vo = (r && r.userInfoVO) || {};
    let ui = r && r.userInfo;
    if (typeof ui === 'string') { try { ui = JSON.parse(ui); } catch { ui = { name: ui }; } }
    if (Array.isArray(ui)) ui = ui[0] || {};
    ui = ui && typeof ui === 'object' ? ui : {};
    const name = pickName(ui) || pickName(vo);
    if (!name) console.log('[dcm] 이름 못 찾음. userInfo 키:', Object.keys(ui).join(','), '/ userInfoVO 키:', Object.keys(vo).join(','));

    const list = await json(await call(j, '/selectSmtNewCustomerListPopup.do', { clientid: COMPANY }, '/smtNewCustomerListPopup.do'));
    call(j, '/logout.do').catch(() => {}); // 세션 정리
    if (!list || !Array.isArray(list.gridData)) return res.status(502).json({ error: '내거래처 목록을 읽지 못했어요.' });

    // 판매처명 기준으로 중복(채널별 행)을 합치고 폐업 거래처는 뺀다
    const seen = new Map();
    for (const row of list.gridData) {
      const nm = norm(row.KUKTX);
      if (!nm || /폐업/.test(nm)) continue;
      if (!seen.has(nm)) seen.set(nm, norm(row.ADDR));
    }
    const clients = [...seen.keys()].sort((a, b) => a.localeCompare(b, 'ko'));

    // 저장 키는 로그인 ID의 해시(사람마다 고정, 원래 ID는 남기지 않음)
    const emp = crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 24);
    const token = issue({ emp, name });
    return res.json({ token, me: { emp, name }, clients, rows: list.gridData.length });
  } catch (e) {
    return res.status(502).json({ error: e.name === 'TimeoutError' ? '영업관리시스템 응답이 늦어요. 잠시 후 다시 해 주세요.' : '영업관리시스템에 연결하지 못했어요.' });
  }
}
