import { expect, it } from 'vitest'
import { browserOf } from '../src/lib/install'
const A = 'Mozilla/5.0 (Linux; Android 14; SM-A546E', K = 'AppleWebKit/537.36 (KHTML, like Gecko)', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
for (const [name, ua, touch, want] of [
  ['Chrome', `${A}) ${K} Chrome/140.0 Mobile Safari/537.36`, 5, 'chrome'], ['Samsung', `${A}) ${K} SamsungBrowser/28.0 Chrome/130.0 Mobile Safari/537.36`, 5, 'samsung'],
  ['Firefox', 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 5, 'firefox'], ['dentro de outro app', `${A}; wv) ${K} Version/4.0 Chrome/140.0 Mobile Safari/537.36 Instagram 300`, 5, 'app'],
  ['Safari', `${I} Version/18.0 Mobile/15E148 Safari/604.1`, 5, 'safari'], ['Chrome no iPhone', `${I} CriOS/140.0 Mobile/15E148 Safari/604.1`, 5, 'ios'], ['app no iPhone', `${I} Mobile/15E148`, 5, 'app'],
  ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 5, 'safari'],
] as const) it(`reconhece ${name}`, () => expect(browserOf(ua, touch)).toBe(want))
