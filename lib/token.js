// 앱 로그인 토큰: 영업관리시스템 로그인에 성공한 사번만 담아 서명한다.
// 영업관리시스템 ID·비밀번호는 여기에도, 어디에도 저장하지 않는다.
import crypto from 'node:crypto';

const SECRET = process.env.APP_SECRET || '';
const DAYS = 30;

const b64 = (buf) => Buffer.from(buf).toString('base64url');
const sign = (body) => crypto.createHmac('sha256', SECRET).update(body).digest('base64url');

export function issue({ emp, name }) {
  if (!SECRET) throw new Error('APP_SECRET 환경변수가 없습니다');
  const body = b64(JSON.stringify({ emp: String(emp), name: String(name || ''), exp: Date.now() + DAYS * 864e5 }));
  return body + '.' + sign(body);
}

export function verify(token) {
  if (!SECRET || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const good = sign(body);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
