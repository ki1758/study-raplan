// 가상 안드로이드 폰에 APK를 설치해 실제로 눌러 보는 시험. node scripts/phone-test.mjs <apk> <결과 폴더>
import { execSync } from 'node:child_process'; import fs from 'node:fs';
const [apk, out] = process.argv.slice(2), PKG = 'io.github.ki1758.studyraplan'; fs.mkdirSync(out, { recursive: true });
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(s); fs.appendFileSync(out + '/log.txt', s + '\n'); };
const sh = (c, o = {}) => { try { return execSync(c, { encoding: 'utf8', maxBuffer: 1e8, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'], ...o }); } catch (e) { return 'ERR ' + (e.stdout || '') + (e.stderr || e.message); } };
const adb = c => sh('adb ' + c), wait = ms => new Promise(r => setTimeout(r, ms));
const shot = n => { fs.writeFileSync(`${out}/${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7 })); };
let ws, id = 0; const wtg = new Map();
async function attach() {
  if (ws) try { ws.close(); } catch {}
  for (let i = 0; i < 40; i++) {
    const m = adb('shell cat /proc/net/unix').match(/webview_devtools_remote_\d+/g);
    if (m) { adb(`forward tcp:9333 localabstract:${m[m.length - 1]}`); try {
      const t = (await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(5000) })).json()).find(x => /localhost/.test(x.url));
      if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        ws.onmessage = e => { const o = JSON.parse(e.data); if (o.id) { wtg.get(o.id)?.(o); wtg.delete(o.id); } else if (o.method === 'Runtime.exceptionThrown') log('JS ERROR', o.params.exceptionDetails.exception?.description || o.params.exceptionDetails.text); else if (o.method === 'Runtime.consoleAPICalled' && o.params.type === 'error') log('CONSOLE', o.params.args.map(a => a.value || a.description).join(' ')); };
        await cdp('Runtime.enable'); return; }
    } catch {} }
    await wait(1500);
  }
  throw new Error('WebView에 연결하지 못함');
}
const cdp = (method, params = {}) => new Promise((r, j) => { const n = ++id; wtg.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); setTimeout(() => j(new Error('timeout ' + method)), 30000); });
const ev = async e => { const r = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const click = s => ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e)throw new Error('없음 '+${JSON.stringify(s)});e.click()})()`);
const fill = (s, v) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
const st = () => ev(`JSON.parse(localStorage['study-replan.v1'])`);
const start = async () => { adb(`shell am start -W -n ${PKG}/.MainActivity`); await wait(5000); await attach(); await wait(2500); };
const ok = (n, c, x = '') => log(c ? 'OK  ' : 'FAIL', n, x);
const top = () => /mCurrentFocus.*|topResumedActivity.*/.exec(adb('shell dumpsys window') + adb('shell dumpsys activity activities'))?.[0] || '';
setTimeout(() => { log('시간 초과로 끝냄'); process.exit(0); }, 13 * 60e3);
const steps = {
  async 설치와_첫_실행() { adb('root'); await wait(3000); adb('wait-for-device'); adb('shell setprop persist.sys.timezone Asia/Seoul'); adb('shell settings put global window_animation_scale 0'); adb('shell settings put global hide_error_dialogs 1'); adb('shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS'); await wait(20000); // 가상 폰이 느려서 뜨는 '런처 응답 없음' 창이 뒤로 가기를 가로채지 않게
    log(adb(`install -r ${apk}`).trim()); await start();
    log('webview', await ev('navigator.userAgent.match(/Chrome\\/\\S+/)[0]')); ok('비밀번호 만들기 창', await ev(`document.getElementById('pin').classList.contains('on')`)); shot('1-first'); },
  async 계획_추가() { await fill('#pin-a', '1234'); await fill('#pin-b', '1234'); await click('#pin-ok'); await click('#t-plan'); await click('#add');
    ok('비밀번호 없이 올리기', await ev(`!document.getElementById('pin').classList.contains('on')&&!!document.getElementById('form')`));
    await fill('#f-name', '쎈 수학 4-2'); await fill('#f-to', '240'); shot('2-form'); await click('#form [type=submit]'); shot('3-plan');
    await click('[data-lock]'); ok('수정은 비밀번호', await ev(`document.getElementById('pin').classList.contains('on')`)); adb('shell input keyevent 4'); await wait(700); ok('뒤로 가기로 비밀번호 창 닫힘', await ev(`!document.getElementById('pin').classList.contains('on')`)); },
  async 오늘_화면() { ok('앱이 앞에 있음', top().includes(PKG), top()); await click('#t-today'); await wait(4000); shot('4-today');
    log(await ev(`JSON.stringify({fonts:[...document.fonts].map(f=>f.family+':'+f.status),canvas:document.querySelectorAll('.room canvas').length,inset:getComputedStyle(document.documentElement).getPropertyValue('--safe-area-inset-top'),bodytop:getComputedStyle(document.querySelector('header')).paddingTop,w:innerWidth,h:innerHeight,sw:document.documentElement.scrollWidth})`));
    ok('3D 고양이 방', await ev(`document.querySelectorAll('.room canvas').length===1`)); ok('가로로 안 넘침', await ev('document.documentElement.scrollWidth<=innerWidth'));
    await click('#qlist .chk'); let s = await st(); ok('완료 → 1점', s.pet.pts === 1); shot('5-done'); await click('.pts'); adb('shell input keyevent 4'); await wait(700); ok('뒤로 가기로 가게 닫힘', await ev(`!document.getElementById('shop').classList.contains('on')`)); },
  async 알림() { adb(`shell pm grant ${PKG} android.permission.POST_NOTIFICATIONS`); await click('#t-plan'); await ev(`document.querySelector('details.parent').open=true`); await click('#nt-on'); await wait(4000); ok('설정 화면으로 튕기지 않음', top().includes(PKG), top());
    log('err', await ev(`document.getElementById('nt-err')?.textContent||''`)); ok('알림 켜짐', await ev(`!!document.getElementById('nt-off')`)); await ev(`document.getElementById('nt-off')?.scrollIntoView({block:'center'})`); await wait(500); shot('6-noti');
    log('예약', await ev(`Capacitor.Plugins.LocalNotifications.getPending().then(r=>r.notifications.length+'개, 첫 번째: '+r.notifications.map(x=>x.body)[0])`));
    await click('#nt-test'); await wait(2000); ok('미리보기 알림', adb('shell dumpsys notification --noredact').includes('오늘의 학습지가 준비됐어요')); adb('shell cmd statusbar expand-notifications'); await wait(1500); shot('7-shade'); adb('shell cmd statusbar collapse'); await wait(800); },
  async 뒤로_가기로_내리기() { await click('#t-plan'); adb('shell input keyevent 4'); await wait(800); ok('계획 → 오늘', await ev(`document.getElementById('t-today').getAttribute('aria-current')==='page'`)); adb('shell input keyevent 4'); await wait(1500); ok('오늘에서 뒤로 → 홈', !top().includes(PKG), top()); },
  async 다음날_아침_알림() { adb('shell cmd notification cancel_all'); adb(`shell am force-stop com.android.chrome`); adb('shell settings put global auto_time 0'); adb('shell service call notification 1');
    const t = new Date(Date.now() + 864e5); t.setUTCHours(22, 59, 30, 0); while (t - Date.now() < 36e5) t.setTime(+t + 864e5); // 서울 오전 7:59:30
    const want = await ev(`Capacitor.Plugins.LocalNotifications.getPending().then(r=>(r.notifications.find(x=>+new Date(x.schedule.at)===${+t + 30000})||{}).id)`); log('기다리는 알림', want);
    log(adb(`shell date @${Math.floor(t / 1000)}`).trim()); adb('shell am broadcast -a android.intent.action.TIME_SET'); let hit = '';
    for (let i = 0; i < 24 && !hit; i++) { await wait(10000); const jump = { 15: 1200, 19: 3600 }[i]; if (jump) { log('시각 넘기기', adb(`shell date @${Math.floor(t / 1000) + 30 + jump}`).trim()); adb('shell am broadcast -a android.intent.action.TIME_SET'); await wait(5000); } const d = adb('shell dumpsys notification --noredact'); const m = d.match(new RegExp(`pkg=${PKG}[^\\n]*id=${want}\\b`)); if (m) hit = m[0].slice(0, 120) + ' @' + adb('shell date').trim() + ' ' + (d.match(/android\.text=String \((.*?)\)/) || [])[1]; }
    ok('앱을 닫아 둬도 아침에 울림', !!hit, hit || adb('shell dumpsys alarm').split('\n').filter(l => l.includes(PKG)).slice(0, 6).join('\n'));
    log('남은 예약', await ev(`Capacitor.Plugins.LocalNotifications.getPending().then(r=>r.notifications.map(x=>x.id+' '+new Date(x.schedule.at).toISOString()).sort().slice(0,3).join(' | '))`)); },
  async 화면_프로그램이_죽어도() { adb(`shell am start -W -n ${PKG}/.MainActivity`); await wait(4000); const pid = () => adb(`shell pidof ${PKG}`).trim(), p = pid();
    const r = adb('shell ps -A -o PID,NAME').split('\n').filter(l => /webview.*sandboxed/.test(l)).map(l => l.trim().split(/\s+/)[0]); log('죽일 화면 프로그램', r); r.forEach(x => adb(`shell kill -9 ${x}`)); await wait(8000);
    ok('앱이 꺼지지 않음', p && pid() === p && top().includes(PKG), top()); await attach(); await wait(2500); const s = await st(); ok('화면이 다시 뜨고 기록 유지', s.books.length === 1 && await ev(`document.querySelectorAll('.room canvas').length===1`)); shot('9-again'); },
  // 웹뷰 자체가 플레이 서비스의 글꼴 창구에 이어져 있어서, 켜는 순간 플레이 서비스가 다시 시작되면 앱도 꺼질 수 있다(앱에서 못 막음).
  // 그래서 꺼졌는지는 기록만 하고, 다시 열었을 때 기록이 남아 있는지를 본다.
  async 플레이_서비스가_죽어도() { adb(`shell am force-stop ${PKG}`); adb(`shell am start -n ${PKG}/.MainActivity`); const p = []; for (let i = 0; i < 6; i++) { adb('shell pkill -9 -f com.google.android.gms.persistent'); await wait(700); p.push(/^\d+$/.test(adb(`shell pidof ${PKG}`).trim()) ? '켜짐' : '꺼짐'); }
    log('앱 상태', p); await wait(5000); await start(); const s = await st(); ok('다시 열면 기록 유지', s.books.length === 1 && s.pet.pts === 1); },
  async 껐다_켜기_인터넷_없이() { adb(`shell am force-stop ${PKG}`); adb('shell svc wifi disable'); adb('shell svc data disable'); await start(); const l = (await st()).pet.love; adb(`shell am force-stop ${PKG}`); await start(); const s = await st(); ok('기록 유지', s.books.length === 1 && s.pet.pts === 1); ok('호감도 +1', s.pet.love === l + 1, [l, s.pet.love]); await wait(2500); shot('8-offline'); ok('고양이 방', await ev(`document.querySelectorAll('.room canvas').length===1`)); },
  async 덮어_설치() { log(adb(`install -r ${apk}`).trim()); await start(); const s = await st(); ok('덮어 설치해도 기록 유지', s.books.length === 1 && s.pin); log(adb(`shell dumpsys package ${PKG}`).split('\n').filter(l => /versionCode|versionName/.test(l)).join(' ').trim()); }
};
for (const [n, f] of Object.entries(steps)) { log('---', n); try { await f(); } catch (e) { log('FAIL', n, e.message); try { shot('fail-' + n); } catch {} } }
fs.writeFileSync(out + '/exit.txt', adb(`shell dumpsys activity exit-info ${PKG}`)); fs.writeFileSync(out + '/logall.txt', adb('logcat -d -b main,system,crash,events').split('\n').filter(l => /studyraplan|am_kill|am_proc_died|am_crash|lowmemorykiller|sandboxed_process|chromium|DEBUG +:|AndroidRuntime/.test(l)).slice(-600).join('\n'));
fs.writeFileSync(out + '/logcat.txt', adb('logcat -d *:E').split('\n').filter(l => /AndroidRuntime|Capacitor|studyraplan|chromium/.test(l)).slice(-150).join('\n'));
process.exit(0);
