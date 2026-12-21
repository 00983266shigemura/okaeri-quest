/* ============================================================
   v31 発火試験（そら 対 パパ の きょうそう）
   本物の index.html の中（IIFEの内側）へ差し込んで、本物の関数をそのまま呼ぶ。
   再実装のコピーではない＝実装が変われば試験も落ちる。
   読み取りはすべて「無ければ FAIL」で受けて、例外で試験が止まらないようにする。
   ============================================================ */
var T = { pass: 0, fail: 0, log: [] };
function ok(name, cond, extra){
  if (cond) { T.pass++; T.log.push('PASS ' + name); }
  else { T.fail++; T.log.push('FAIL ' + name + (extra !== undefined ? ('  [' + extra + ']') : '')); }
}
function eq(name, a, b){ ok(name, a === b, 'actual=' + a + ' expected=' + b); }
function step(name, fn){
  try { fn(); }
  catch (e) { T.fail++; T.log.push('FAIL ' + name + '  [例外 ' + e + ']'); }
}

/* ---- 保存された設定を捨てて、この版の DEFAULT_SETTINGS から作り直す ----
   同じ番地で前の版を動かしていると、端末に残った古い設定がそのまま使われ、
   札の定義を変えても試験に反映されない（負の対照が空振りする）。
   load() は state が入ったままだと入れ替えないので、先に空にしてから呼ぶ。 */
state = null;
try { window.localStorage.clear(); } catch(e) {}
load();

/* ---- 環境の差し替え（時刻・音・確認・待ち時間） ---- */
var _setTimeout = window.setTimeout;
window.setTimeout = function(f){ try { f(); } catch(e) { T.log.push('ERR in setTimeout: ' + e); } return 0; };

/* 音は差し替えない。本物の snd* をそのまま鳴らしにいかせて、
   tools/mkpage.py の無音化が本当に効いているかを T11 で確かめる。
   絵を描く処理だけは、試験を速くするために止める（音とは関係ない）。 */
confetti = function(){};
drawHanamaru = function(){};

var FAKE_MIN = 17 * 60 + 0;     /* 17:00 */
nowMin = function(){ return FAKE_MIN; };
todayStr = function(){ return '2026-09-16'; };

var ANSWER = true, LASTCONFIRM = '', CONFIRMLOG = [];
askConfirm = function(msg, y, n, cb){ LASTCONFIRM = msg; CONFIRMLOG.push(msg); cb(ANSWER); };

/* ---- 道具（無いものは null／-1／(なし) を返す＝例外にしない） ---- */
/* vs＝「パパと競争する？」の こたえ。省略＝どのクエストも はい（v31〜v32の試験をそのまま使う）／
   'ask'＝まだ聞いていない／'solo'＝どのクエストも いいえ */
function setDay(rest, phase, vs){
  calcRestDay = function(){ return rest; };
  state.today = null;
  state.stamps = 0; state.lastStampDate = ''; state.lastBugDate = '';
  ensureToday();
  state.today.rest = rest;
  if (vs === 'ask') state.today.vs = {};
  else if (vs === 'solo') state.today.vs = { morning: false, main: false, main2: false, after: false };
  else state.today.vs = { morning: true, main: true, main2: true, after: true };
  if (phase) state.today.phase = phase;
  partsOpen = {};
  save();
  render();
}
function rowsOf(id){
  var box = $(id), out = [], i, c;
  if (!box) return out;
  for (i = 0; i < box.childNodes.length; i++) {
    c = box.childNodes[i];
    if (c.className === 'vsRow') out.push(c);
  }
  return out;
}
function rowLen(id, i){ var r = rowsOf(id)[i]; return r ? r.childNodes.length : -1; }
function cardAt(id, i, who){
  var rows = rowsOf(id);
  if (!rows[i]) return null;
  var cs = rows[i].childNodes;
  if (cs.length === 1) return cs[0];
  return (who === 'papa') ? cs[1] : cs[0];
}
function cardCls(id, i, who){ var c = cardAt(id, i, who); return c ? c.className : '(なし)'; }
function cardWho(id, i, who){
  var c = cardAt(id, i, who);
  var n = c && c.childNodes[0];
  return (n && n.textContent) || '(なし)';
}
function click(el){
  var ev = document.createEvent('MouseEvents');
  ev.initEvent('click', true, true);
  el.dispatchEvent(ev);
}
function tap(id, i, who){
  var c = cardAt(id, i, who);
  if (!c) { T.log.push('WARN no card ' + id + ' ' + i + ' ' + who); return; }
  click(c);
}
function partBtns(card){
  var out = [], all, i;
  if (!card) return out;
  all = card.getElementsByTagName('div');
  for (i = 0; i < all.length; i++) {
    if (all[i].className.indexOf('partBtn') === 0) out.push(all[i]);
  }
  return out;
}
/* 中が分かれる札も、できたになるまで面倒を見て押し切る（そら側） */
function tapFull(kind, id, i){
  var guard = 0, card, bs, k, pushed;
  if (doneFor(kind, 'sora')[i]) return;
  tap(id, i, 'sora');
  while (!doneFor(kind, 'sora')[i] && guard++ < 10) {
    card = cardAt(id, i, 'sora');
    if (!card) break;
    bs = partBtns(card);
    if (bs.length === 0) break;
    pushed = false;
    for (k = 0; k < bs.length; k++) {
      if (bs[k].className.indexOf('done') < 0) { click(bs[k]); pushed = true; break; }
    }
    if (!pushed) break;
  }
}
function tapAllSora(kind, id){
  var n = tasksOf(kind).length, i;
  for (i = 0; i < n; i++) { if (!doneFor(kind, 'sora')[i]) tapFull(kind, id, i); }
}
function tapAllPapa(kind, id){
  var n = tasksOf(kind).length, i;
  for (i = 0; i < n; i++) { if (!doneFor(kind, 'papa')[i]) tap(id, i, 'papa'); }
}
function txt(id){ var e = $(id); return (e && e.textContent) || ''; }
function nth(id, i){ var e = $(id); var c = e && e.childNodes[i]; return (c && c.textContent) || '(なし)'; }
function nlen(id){ var e = $(id); return e ? e.childNodes.length : -1; }
/* れんらくちょう（ふたり共通の札）の位置。v39 で朝の札が1枚ふえて 4→5（T24-1 で中身も確かめる） */
var RENRAKU = 5;
function headText(id, i){
  var box = $(id), h = box && box.childNodes[0], c = h && h.childNodes[i];
  return (c && c.textContent) || '(なし)';
}

/* ============================================================
   T1 画面の作り＝そら／パパ の2れつ
   ============================================================ */
step('T1', function(){
  setDay(false, 'morning');
  var box = $('morningCards'), heads = 0, i;
  for (i = 0; i < box.childNodes.length; i++) {
    if (box.childNodes[i].className === 'vsHead') heads++;
  }
  eq('T1-1 れつの見出しは1つ', heads, 1);
  eq('T1-2 見出しの左は そら', headText('morningCards', 0), 'そら');
  eq('T1-3 見出しの右は パパ', headText('morningCards', 1), 'パパ');
  eq('T1-4 行の数＝札の数（平日の朝は9）', rowsOf('morningCards').length, 9);
  eq('T1-5 ふつうの行はカード2枚', rowLen('morningCards', 0), 2);
  eq('T1-6 れんらくちょうの行はカード1枚', rowLen('morningCards', RENRAKU), 1);
  ok('T1-7 れんらくちょうの札に both が付く',
     cardCls('morningCards', RENRAKU, 'sora').indexOf('both') >= 0, cardCls('morningCards', RENRAKU, 'sora'));
  eq('T1-8 左の札の名前は そら', cardWho('morningCards', 0, 'sora'), 'そら');
  eq('T1-9 右の札の名前は パパ', cardWho('morningCards', 0, 'papa'), 'パパ');
  eq('T1-10 共通の札の名前は そらと パパ', cardWho('morningCards', RENRAKU, 'sora'), 'そらと パパ');
});

/* ============================================================
   T2 ふたり共通の札（れんらくちょう）
   ============================================================ */
step('T2', function(){
  setDay(false, 'morning');
  tap('morningCards', RENRAKU, 'sora');
  ok('T2-1 共通の札を押すと そらが できた', state.today.doneMorning[RENRAKU] === true);
  ok('T2-2 共通の札を押すと パパも できた', state.today.pMorning[RENRAKU] === true);
  eq('T2-3 ほかの札は動かない', !!state.today.pMorning[0], false);
  ANSWER = true;
  tap('morningCards', RENRAKU, 'sora');
  ok('T2-4 とりけすと そらが もどる', !state.today.doneMorning[RENRAKU]);
  ok('T2-5 とりけすと パパも もどる', !state.today.pMorning[RENRAKU]);
});

/* ============================================================
   T3 パパの札＝押すだけ
   ============================================================ */
step('T3a', function(){
  setDay(false, 'morning');
  tap('morningCards', 0, 'papa');
  ok('T3-1 パパの札はパパだけ できた', state.today.pMorning[0] === true);
  ok('T3-2 そらの札は動かない', !state.today.doneMorning[0]);
  tap('morningCards', 2, 'papa');
  ok('T3-3 中が分かれる札も パパは1回で できた', state.today.pMorning[2] === true);
  eq('T3-4 パパの札に中のボタンは無い', partBtns(cardAt('morningCards', 2, 'papa')).length, 0);
  ANSWER = true;
  tap('morningCards', 0, 'papa');
  ok('T3-5 パパの札も とりけせる', !state.today.pMorning[0]);
});
step('T3b', function(){
  setDay(false, 'main2');
  LASTCONFIRM = '';
  tap('main2Cards', 1, 'papa');
  ok('T3-6 パパのおふろは2択を出さない', LASTCONFIRM === '', 'confirm=' + LASTCONFIRM);
  ok('T3-7 パパのおふろで できた', state.today.pMain2[1] === true);
  ok('T3-8 パパのおふろで せんとうにならない', state.today.sento === false);
  tap('main2Cards', 0, 'papa');
  ok('T3-9 パパのごはんで たちあるきの記録は動かない', state.today.walked === false);
  eq('T3-10 どうがタイムは30ふんのまま', rewardMinToday(), 30);
});

/* ============================================================
   T4 かちの判定
   ============================================================ */
step('T4a', function(){
  setDay(false, 'morning');
  ok('T4-1 はじめは かちは きまっていない', winnerOf('morning') === null);
  tapAllPapa('morning', 'morningCards');
  eq('T4-2 パパが先にそろえると パパの かち', winnerOf('morning'), 'papa');
  eq('T4-3 パパが勝っても画面は進まない', state.today.phase, 'morning');
  ok('T4-4 そらはまだ できていない', !allDoneFor('morning', 'sora'));
  ok('T4-5 共通の札は そらの側も できた', state.today.doneMorning[RENRAKU] === true);
  tapAllSora('morning', 'morningCards');
  eq('T4-6 そらがそろえると 画面が進む', state.today.phase, 'morningEnd');
  eq('T4-7 かちは パパのまま（あとから追い越さない）', winnerOf('morning'), 'papa');
  eq('T4-8 いってらっしゃいの画面に かちの1行', txt('mEndWin'), '🏆 パパの かち！');
});
step('T4b', function(){
  setDay(false, 'morning');
  tapAllSora('morning', 'morningCards');
  eq('T4-9 そらが先にそろえると そらの かち', winnerOf('morning'), 'sora');
  eq('T4-10 画面も進む', state.today.phase, 'morningEnd');
  eq('T4-11 かちの1行は そら', txt('mEndWin'), '🏆 そらの かち！');
});
step('T4c', function(){
  setDay(true, 'main');
  eq('T4-12 休日はクエスト②の札が0枚', main2TaskList().length, 0);
  ok('T4-13 札が0枚のクエストで かちは きまらない', allDoneFor('main2', 'papa') === false);
});

/* ============================================================
   T5 とくてん表（そら ○／○　パパ ○／○）
   ============================================================ */
step('T5', function(){
  setDay(false, 'morning');
  eq('T5-1 はじめは 2つの表示', nlen('hdProgM'), 2);
  ok('T5-2 左は そら 0／9', nth('hdProgM', 0).indexOf('そら 0／9') === 0, nth('hdProgM', 0));
  ok('T5-3 右は パパ 0／9', nth('hdProgM', 1).indexOf('パパ 0／9') === 0, nth('hdProgM', 1));
  tap('morningCards', 0, 'papa');
  ok('T5-4 パパを1つ押すと パパ 1／9', nth('hdProgM', 1).indexOf('パパ 1／9') === 0, nth('hdProgM', 1));
  ok('T5-5 そらは 0／9 のまま', nth('hdProgM', 0).indexOf('そら 0／9') === 0, nth('hdProgM', 0));
  tapAllPapa('morning', 'morningCards');
  eq('T5-6 かちが きまると 3つめの行が出る', nlen('hdProgM'), 3);
  eq('T5-7 その行は トロフィーと名前', nth('hdProgM', 2), '🏆 パパの かち！');
});

/* ============================================================
   T6 ごほうびは そらがクリアしたときだけ
   ============================================================ */
step('T6', function(){
  setDay(false, 'main');
  tapAllPapa('main', 'mainCards');
  eq('T6-1 パパがクエスト①を終えても画面はそのまま', state.today.phase, 'main');
  eq('T6-2 クエスト①の かちは パパ', winnerOf('main'), 'papa');
  tapAllSora('main', 'mainCards');
  eq('T6-3 そらが終えてクエスト②へ', state.today.phase, 'main2');
  tapAllPapa('main2', 'main2Cards');
  eq('T6-4 パパがクエスト②を終えても どうがタイムへ行かない', state.today.phase, 'main2');
  ok('T6-5 クエスト②の かちは パパ', winnerOf('main2') === 'papa');
  ANSWER = true;   /* ごはん＝たちあるかなかった／おふろ＝せんとう */
  tapAllSora('main2', 'main2Cards');
  eq('T6-6 そらが終えると はなまる（celeb1）', state.today.phase, 'celeb1');
  ok('T6-7 はなまるに かちの1行が出る', txt('celebLines').indexOf('🏆 パパの かち！') >= 0, txt('celebLines'));
  ok('T6-8 せんとうボーナスは そらの2択で効く', state.today.sento === true);
  /* v44＝せんとう35 ＋ タイムアタック1（すぐ おえた）＋ 7じまえ1（17:00）＝37。きょうそうは パパの かち＝ふえない */
  eq('T6-9 どうがタイムは37ふん（v44）', rewardMinToday(), 37);
  eq('T6-10 はなまるの次は どうがタイム', celeb1Contents().btn, 'どうがタイムへ ▶');
  ok('T6-11 見られる分数が0より多い', rewardMinToday() > 0, 'mins=' + rewardMinToday());
});

/* ============================================================
   T7 ごはんの2択（そら側）は いままでどおり効く
   ============================================================ */
step('T7', function(){
  setDay(false, 'main2');
  ANSWER = false;   /* 「たちあるいた －5ふん」を選ぶ */
  tapFull('main2', 'main2Cards', 0);
  ok('T7-1 たちあるいた が記録される', state.today.walked === true);
  eq('T7-2 どうがタイムが5ふん みじかくなる', rewardMinToday(), 25);
  ANSWER = true;
  tap('main2Cards', 0, 'sora');        /* とりけす */
  ok('T7-3 とりけすと たちあるきも もどる', state.today.walked === false);
  eq('T7-4 どうがタイムは30ふんに もどる', rewardMinToday(), 30);
});

/* ============================================================
   T8 おやすみクエストと きょうの けっか
   ============================================================ */
step('T8', function(){
  setDay(false, 'after');
  state.today.win = { morning: 'sora', main: 'sora', main2: 'papa' };
  ANSWER = true;
  tapAllPapa('after', 'afterCards');
  eq('T8-1 パパがおやすみクエストを終えても進まない', state.today.phase, 'after');
  tapAllSora('after', 'afterCards');
  eq('T8-2 そらが終えると できました（celeb2）', state.today.phase, 'celeb2');
  ok('T8-3 できました に かちの1行', txt('celebLines').indexOf('🏆 パパの かち！') >= 0, txt('celebLines'));
  var tl = winTally();
  eq('T8-4 そらの かち回数', tl.sora, 2);
  eq('T8-5 パパの かち回数', tl.papa, 2);
  state.today.phase = 'night';
  nightDrawn = '';
  render();
  eq('T8-6 おやすみ画面の けっか', txt('nightScore'), 'きょうの きょうそう　そら 2かい　パパ 2かい');
});

/* ============================================================
   T9 これまでの作りが こわれていないか（回帰）
   ============================================================ */
step('T9a', function(){
  setDay(false, 'morning');
  eq('T9-1 平日の朝は札9枚', morningTaskList().length, 9);
  setDay(true, 'morning');
  eq('T9-2 休日の朝は札5枚', morningTaskList().length, 5);
  eq('T9-3 休日の朝も2れつ', rowLen('morningCards', 0), 2);
  setDay(false, 'main');
  eq('T9-4 クエスト①は6枚', mainTaskList().length, 6);
  eq('T9-5 クエスト②は4枚', main2TaskList().length, 4);
  setDay(true, 'main');
  eq('T9-6 休日のクエストは6枚', mainTaskList().length, 6);
  eq('T9-7 休日のクエストも2れつ', rowsOf('mainCards').length, 6);
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T9-8 休日も はなまるまで通る', state.today.phase, 'celeb1');
});
step('T9b', function(){
  setDay(false, 'after');
  ANSWER = true;
  tapAllSora('after', 'afterCards');
  eq('T9-9 おやすみクエストの次は celeb2', state.today.phase, 'celeb2');
  state.today.phase = 'stamp';
  render();
  eq('T9-10 スタンプが1つ増える', state.stamps, 1);
  state.today.phase = 'zukan';
  render();
  ok('T9-11 むしずかんの枠は えらんだ なかまの数（v45＝108ひきを なかま5つ・1画面は36まで）', nlen('zkGrid') === window.ZL.inCat(zkCat).length && nlen('zkGrid') > 0 && nlen('zkGrid') <= 36, nlen('zkGrid') + '・' + zkCat);
  state.today.phase = 'night';
  nightDrawn = '';
  render();
  ok('T9-12 おやすみ画面が出る', $('scrNight').className.indexOf('on') >= 0);
});
/* T9c・T9d は v33 で中身を入れかえた（しげ指示「ごほうび動画までの実行期限をすべてなくして」）。
   v32までは「20:30を過ぎたら ピタゴラなし」「20:15を過ぎたら どうがタイム0ふん」を確かめていた。 */
step('T9c', function(){
  FAKE_MIN = 20 * 60 + 45;
  setDay(false, 'after');
  ANSWER = true;
  tapAllSora('after', 'afterCards');
  eq('T9-13 20:45に おえても ピタゴラタイムへ進む（ねる時間の しめきりは無い）', state.today.phase, 'celeb2');
  ok('T9-14 ピタゴラタイムの ことばが出る', txt('celebLines').indexOf('ピタゴラタイム') >= 0, txt('celebLines'));
  FAKE_MIN = 17 * 60;
});
step('T9d', function(){
  FAKE_MIN = 20 * 60 + 30;
  setDay(false, 'main2');
  ANSWER = true;
  tapAllSora('main2', 'main2Cards');
  /* v44（2026-12-12 しげ指示）＝8じを すぎた分だけ へる。ただし 10ぷんは のこる。
     せんとう35＋パパに かった1＝36 から 30ぷん すぎ → 6 ではなく 10。ひかれたのは 26。 */
  eq('T9-15 20:30に おえても どうがタイムへは進める', celeb1Contents().btn, 'どうがタイムへ ▶');
  ok('T9-15b はなまるの分数は10ぷん（8じを30ぷん すぎた）', txt('celebLines').indexOf('どうがタイム 10ぷん！') >= 0, txt('celebLines'));
  ok('T9-15c へった分が そのまま出る', txt('celebLines').indexOf('8じを すぎた －26ぷん') >= 0, txt('celebLines'));
  FAKE_MIN = 17 * 60;
});
step('T9e', function(){
  setDay(false, 'morning');
  delete state.today.pMorning;
  delete state.today.win;
  ensureToday();
  ok('T9-16 古い「きょう」にパパの入れ物が足される', !!state.today.pMorning);
  ok('T9-17 古い「きょう」に しょうはいの入れ物が足される', !!state.today.win);
  render();
  eq('T9-18 描き直しても札は9枚', rowsOf('morningCards').length, 9);
});


/* ============================================================
   T10 査読の指摘3件（2026-09-16・design-reviewer）への直しの試験
   ============================================================ */
step('T10a', function(){
  /* 指摘1＝とりけしで かち が もどらない（パパ側） */
  setDay(false, 'morning');
  tapAllPapa('morning', 'morningCards');
  eq('T10-1 パパが先にそろえて かち', winnerOf('morning'), 'papa');
  ANSWER = true;
  tap('morningCards', 0, 'papa');                  /* 押しまちがいを とりけす */
  ok('T10-2 パパは未完了にもどる', !allDoneFor('morning', 'papa'));
  ok('T10-3 かちも もどる', winnerOf('morning') === null, 'win=' + winnerOf('morning'));
  eq('T10-4 とくてん表から 🏆の行が消える', nlen('hdProgM'), 2);
  tapAllPapa('morning', 'morningCards');
  eq('T10-5 押し直せば また パパの かち', winnerOf('morning'), 'papa');
  tapAllSora('morning', 'morningCards');
  eq('T10-6 そらが終えれば画面は進む', state.today.phase, 'morningEnd');
});
step('T10b', function(){
  /* 指摘1＝そら側のとりけし（ふたり共通の札）でも もどる */
  setDay(false, 'morning');
  tapAllSora('morning', 'morningCards');
  eq('T10-7 そらが先にそろえて かち', winnerOf('morning'), 'sora');
  state.today.phase = 'morning';
  render();
  ANSWER = true;
  tap('morningCards', RENRAKU, 'sora');                  /* れんらくちょう＝ふたり共通の札 */
  ok('T10-8 そらもパパも未完了にもどる',
     !allDoneFor('morning', 'sora') && !allDoneFor('morning', 'papa'));
  ok('T10-9 かちも もどる', winnerOf('morning') === null, 'win=' + winnerOf('morning'));
});
step('T10c', function(){
  /* 指摘2＝休日⇄平日の切替が 朝の かち まで消す。
     本物のボタン（設定画面の「きょうの クエストを 切りかえる」）をそのまま押す。 */
  setDay(false, 'main');
  state.today.win = { morning: 'sora', main: 'papa' };
  state.today.doneMorning = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  state.today.pMorning = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  save();
  var _confirm = window.confirm, _alert = window.alert, alerted = false;
  window.confirm = function(){ return true; };
  window.alert = function(){ alerted = true; };
  click($('btnToggleRest'));
  window.confirm = _confirm; window.alert = _alert;
  ok('T10-10 切替はできた（注意文は出ない）', alerted === false);
  ok('T10-11 休日パターンに変わった', state.today.rest === true);
  eq('T10-12 朝の かち は残る', winnerOf('morning'), 'sora');
  ok('T10-13 やり直すクエストの かち は消える', winnerOf('main') === null, 'main=' + winnerOf('main'));
  eq('T10-14 きょうの かぞえも減らない', winTally().sora, 1);
});
step('T10d', function(){
  /* 指摘3＝版が上がった当日、そらが押していた ふたり共通の札を パパへ写す */
  setDay(false, 'morning');
  state.today.doneMorning[RENRAKU] = true;   /* v30の端末＝れんらくちょうだけ済み */
  state.today.pMorning = [];           /* v30には パパの入れ物が無い */
  delete state.today.win;
  ensureToday();
  ok('T10-15 ふたり共通の札が パパへ写る', state.today.pMorning[RENRAKU] === true,
     'pMorning[RENRAKU]=' + state.today.pMorning[RENRAKU]);
  render();
  tapAllPapa('morning', 'morningCards');
  ok('T10-16 その日も パパは勝てる', allDoneFor('morning', 'papa'));
  eq('T10-17 かちは パパ', winnerOf('morning'), 'papa');
});


/* ============================================================
   T11 テストのあいだ 音が出ないこと（2026-09-16 しげ指示）
   本物の snd* を呼ばせたうえで、音の入口が1回も作られていないことを確かめる。
   ============================================================ */
step('T11', function(){
  ok('T11-1 無音化が入っている', typeof window.__audioMade === 'number',
     '__audioMade=' + window.__audioMade);
  var before = window.__audioAsked;
  setDay(false, 'morning');
  tap('morningCards', 0, 'papa');          /* 本物の sndTap が走る */
  tap('morningCards', 0, 'papa');          /* とりけし＝本物の sndUndo が走る */
  ok('T11-2 音を出そうとはしている（試験が素通りでない）',
     window.__audioAsked > before, 'asked=' + window.__audioAsked + ' before=' + before);
  eq('T11-3 音の入口は1回も作られていない', window.__audioMade, 0);
  ok('T11-4 AudioContext は使うと失敗する形になっている',
     typeof window.AudioContext === 'function' && window.AudioContext.name === 'blocked',
     'name=' + (window.AudioContext && window.AudioContext.name));
  ok('T11-5 動画の枠は作らない', mountPlayer.toString().indexOf('{}') > 0 ||
     mountPlayer.toString().replace(/\s/g, '').indexOf('function(){}') >= 0,
     mountPlayer.toString().slice(0, 40));
});

/* ============================================================
   T12〜T17 v33（2026-10-14 しげ指示）
   ①ごほうび動画までの実行期限をすべてなくす
   ②すべてのクエストで「パパと競争する？」を聞き、はい／いいえ で パパの れつを出し分ける
   ③おかえり画面の「ふつうの日」「まちこ先生の日」＝後者は ワークと ごはんを 入れない
   ④「しじまちゲーム」を「ぷちゲーム」へ
   ============================================================ */
function isOn(id){ var e = $(id); return !!e && e.className.indexOf('on') >= 0; }
function headCount(id){
  var box = $(id), n = 0, i;
  if (!box) return -1;
  for (i = 0; i < box.childNodes.length; i++) { if (box.childNodes[i].className === 'vsHead') n++; }
  return n;
}

/* T12 「パパと競争する？」の確認画面 */
step('T12a', function(){
  setDay(false, 'morning', 'ask');
  ok('T12-1 おはようクエストの前に 確認画面が出る', isOn('scrVsAsk'), $('scrVsAsk').className);
  ok('T12-2 札の画面は まだ出ない', !isOn('scrMorning'));
  eq('T12-3 確認画面の題は おはよう クエスト', txt('vsAskTitle'), 'おはよう クエスト');
  ok('T12-4 ことばは「パパと きょうそう する？」', txt('scrVsAsk').indexOf('パパと きょうそう する？') >= 0, txt('scrVsAsk'));
  eq('T12-5 はい の ボタン', txt('btnVsYes'), 'はい');
  eq('T12-6 いいえ の ボタン', txt('btnVsNo'), 'いいえ');
  click($('btnVsYes'));
  ok('T12-7 はい が記録される', state.today.vs.morning === true);
  ok('T12-8 札の画面が出る', isOn('scrMorning'));
  eq('T12-9 はい＝2れつ', rowLen('morningCards', 0), 2);
  eq('T12-10 れつの見出しが出る', headCount('morningCards'), 1);
});
step('T12b', function(){
  setDay(false, 'main', 'ask');
  eq('T12-11 クエスト①（おかえりタイムアタック）の前にも聞く', txt('vsAskTitle'), 'おかえりタイムアタック');
  click($('btnVsYes'));
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T12-12 クエスト①のあと クエスト②へ', state.today.phase, 'main2');
  ok('T12-13 クエスト②の前にも聞く', isOn('scrVsAsk'));
  eq('T12-14 題は クエスト②', txt('vsAskTitle'), 'クエスト②');
  ok('T12-15 クエスト①クリアの お祝いが 上に出ている', $('ovCeleb').className.indexOf('on') >= 0);
  click($('btnVsNo'));
  ok('T12-16 クエスト②は いいえ が記録される', state.today.vs.main2 === false);
  ok('T12-17 クエスト①の こたえは そのまま', state.today.vs.main === true);
  eq('T12-18 クエスト②は1れつ', rowLen('main2Cards', 0), 1);
});
step('T12c', function(){
  setDay(false, 'after', 'ask');
  eq('T12-19 おやすみクエストの前にも聞く', txt('vsAskTitle'), 'おやすみクエスト');
  setDay(true, 'main', 'ask');
  eq('T12-20 休日のクエストの前にも聞く', txt('vsAskTitle'), 'きょうの クエスト');
  setDay(true, 'morning', 'ask');
  eq('T12-21 休日の朝の前にも聞く', txt('vsAskTitle'), 'おはよう クエスト');
  ok('T12-22 休日のクエスト②（札0枚）は聞かない', needVsAsk('main2') === false);
});

/* T13 いいえ＝パパの れつを 出さない */
step('T13a', function(){
  setDay(false, 'morning', 'ask');
  click($('btnVsNo'));
  ok('T13-1 いいえ が記録される', state.today.vs.morning === false);
  eq('T13-2 れつの見出しは出ない', headCount('morningCards'), 0);
  eq('T13-3 行の数は9のまま', rowsOf('morningCards').length, 9);
  eq('T13-4 どの行も そらの札1枚', rowLen('morningCards', 0), 1);
  ok('T13-5 札は 左右いっぱい（solo）', cardCls('morningCards', 0, 'sora').indexOf('solo') >= 0, cardCls('morningCards', 0, 'sora'));
  ok('T13-6 れんらくちょうも solo（またがりではない）',
     cardCls('morningCards', RENRAKU, 'sora').indexOf('solo') >= 0 && cardCls('morningCards', RENRAKU, 'sora').indexOf('both') < 0,
     cardCls('morningCards', RENRAKU, 'sora'));
  var c0 = cardAt('morningCards', 0, 'sora');
  eq('T13-7 札に名前を出さない（1つめは絵文字）', c0 && c0.childNodes[0].className, 'c-emoji');
  eq('T13-8 とくてん表は そらだけ', nlen('hdProgM'), 1);
  ok('T13-9 とくてん表の文字', nth('hdProgM', 0).indexOf('そら 0／9') === 0, nth('hdProgM', 0));
  tap('morningCards', 0, 'sora');
  ok('T13-10 押したあとも solo のまま', cardCls('morningCards', 0, 'sora').indexOf('solo') >= 0 &&
     cardCls('morningCards', 0, 'sora').indexOf('done') >= 0, cardCls('morningCards', 0, 'sora'));
  tapAllSora('morning', 'morningCards');
  eq('T13-11 そらが おえると 画面が進む', state.today.phase, 'morningEnd');
  ok('T13-12 かちは つくらない', winnerOf('morning') === null, 'win=' + winnerOf('morning'));
  eq('T13-13 いってらっしゃいに かちの行は出ない', txt('mEndWin'), '');
});
step('T13b', function(){
  setDay(false, 'main', 'solo');
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T13-14 クエスト②へ進む', state.today.phase, 'main2');
  eq('T13-15 クエスト①クリアの お祝いは出る', txt('celebTitle'), 'タイムアタック クリア！');
  ok('T13-16 お祝いに かちの行は無い', txt('celebLines').indexOf('🏆') < 0, txt('celebLines'));
  tapAllSora('main2', 'main2Cards');
  eq('T13-17 はなまるへ', state.today.phase, 'celeb1');
  ok('T13-18 はなまるに かちの行は無い', txt('celebLines').indexOf('🏆') < 0, txt('celebLines'));
  state.today.phase = 'night';
  nightDrawn = '';
  render();
  eq('T13-19 きょうそうしなかった日は おやすみ画面に けっかを出さない', txt('nightScore'), '');
});
step('T13c', function(){
  setDay(false, 'night', 'solo');
  state.today.vs.morning = true;
  state.today.win = { morning: 'sora' };
  nightDrawn = '';
  render();
  eq('T13-20 1つでも きょうそうした日は けっかを出す', txt('nightScore'), 'きょうの きょうそう　そら 1かい　パパ 0かい');
});

/* T14 おかえり画面の「ふつうの日」「まちこ先生の日」 */
step('T14a', function(){
  setDay(false, 'welcome', 'ask');
  ok('T14-1 おかえり画面が出る', isOn('scrWelcome'));
  /* v44（2026-12-12 しげ指示）＝「まちこせんせいの ひ」を えらぶ画面は廃止。ボタンは「はじめる」の1つ */
  eq('T14-2 はじめる の ボタン', txt('btnDayNormal'), 'はじめる ▶');
  ok('T14-3 まちこせんせいの ひ の ボタンは無い', !$('btnDayMachiko') && txt('scrWelcome').indexOf('まちこ') < 0, txt('scrWelcome'));
  ok('T14-4 10ぷんの ことばは出ない', txt('scrWelcome').indexOf('ぷん') < 0, txt('scrWelcome'));
  ok('T14-5 チャレンジの ボタンは無い', !$('btnChallenge'));
  click($('btnDayNormal'));
  ok('T14-6 はじめる＝ふつうの日が記録される', state.today.machiko === false);
  /* まちこ先生の日は おとなのひと の画面から切りかえる（T18）。ここでは その日の札を確かめるため じかに入れる */
  state.today.machiko = true;
  eq('T14-7 クエスト①へ進む', state.today.phase, 'main');
  ok('T14-8 クエスト①の前に きょうそうの確認', isOn('scrVsAsk'));
  click($('btnVsYes'));
  eq('T14-9 クエスト①は6枚のまま', mainTaskList().length, 6);
  eq('T14-10 クエスト②は2枚', main2TaskList().length, 2);
  eq('T14-11 1枚目は おふろ', main2TaskList()[0] && main2TaskList()[0].t, 'おふろに はいる');
  eq('T14-12 2枚目は ぷちゲーム', main2TaskList()[1] && main2TaskList()[1].t, 'ぷちゲーム');
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  click($('btnVsYes'));
  eq('T14-13 クエスト②の行は2', rowsOf('main2Cards').length, 2);
  CONFIRMLOG = [];
  ANSWER = false;   /* おふろ（せんとうではない） */
  tapAllSora('main2', 'main2Cards');
  eq('T14-14 はなまるへ', state.today.phase, 'celeb1');
  ok('T14-15 ごはんの2択は出ない（出た確認は おふろの1つだけ）',
     CONFIRMLOG.length === 1 && CONFIRMLOG[0].indexOf('ごはん') < 0, CONFIRMLOG.join('|'));
  /* v44＝30 ＋ タイムアタック1 ＋ パパに かった2（クエスト①・②）＋ 7じまえ1 ＝34 */
  eq('T14-16 どうがタイムは34ふん（v44）', rewardMinToday(), 34);
});
step('T14b', function(){
  setDay(false, 'welcome');
  click($('btnDayNormal'));
  ok('T14-17 ふつうの日が記録される', state.today.machiko === false);
  eq('T14-18 クエスト②は4枚', main2TaskList().length, 4);
  eq('T14-19 3枚目は ぷちゲーム', main2TaskList()[2] && main2TaskList()[2].t, 'ぷちゲーム');
  eq('T14-20 4枚目は ワーク', main2TaskList()[3] && main2TaskList()[3].t, 'ワークを する');
  state.today.machiko = true;
  openSettings();
  ok('T14-21 設定画面に まちこせんせいの ひと出る', txt('dayInfo').indexOf('まちこせんせいの ひ') >= 0, txt('dayInfo'));
  $('ovSettings').className = 'ov';
});
step('T14c', function(){
  FAKE_MIN = 9 * 60;
  setDay(false, 'main');
  state.today.machiko = true;
  ok('T14-22 日を えらんだあとは 朝へ戻さない', backToMorningIfIdle() === false);
  state.today.machiko = null;
  ok('T14-23 えらぶ前で 何も押していない朝は 朝へ戻す（v32と同じ）', backToMorningIfIdle() === true);
  FAKE_MIN = 17 * 60;
});

/* T15 ごほうび動画までの 実行期限は 無い */
step('T15', function(){
  ok('T15-1 しめきりバーの部品は無い', !$('limit1') && !$('limit2') && !$('limit3'));
  ok('T15-2 設定に しめきりの値は無い',
     state.settings.videoEndBy === undefined && state.settings.bedCutoff === undefined &&
     state.settings.quest2By === undefined && state.settings.challengeMin === undefined);
  FAKE_MIN = 22 * 60;
  setDay(false, 'main2');
  ANSWER = true;
  tapAllSora('main2', 'main2Cards');
  eq('T15-3 22:00に おえても はなまる', state.today.phase, 'celeb1');
  click($('btnCeleb'));
  eq('T15-4 どうがタイムへ進む', state.today.phase, 'video1');
  /* v44＝22:00 は 8じを 120ぷん すぎ。36 から ひいても 10ぷんは のこる */
  eq('T15-5 見られる時間は10ぷん（おそくなっても 10ぷんは見られる）', videoConf().minutes, 10);
  ok('T15-6 どうがの画面が出る', isOn('scrVideo'));
  FAKE_MIN = 17 * 60;
});

/* T16 なまえの変更 */
step('T16', function(){
  var lists = ['morningTasks', 'morningTasksRest', 'mainTasks', 'mainTasks2', 'holidayTasks', 'afterTasks'], i, j, hit = 0;
  for (i = 0; i < lists.length; i++) {
    for (j = 0; j < state.settings[lists[i]].length; j++) {
      if (state.settings[lists[i]][j].t.indexOf('しじまち') >= 0) hit++;
    }
  }
  eq('T16-1 しじまちゲーム は どこにも無い', hit, 0);
  eq('T16-2 クエスト②の3枚目は ぷちゲーム', state.settings.mainTasks2[2].t, 'ぷちゲーム');
});

/* T17 版が上がった当日（v32の「きょう」）の引き継ぎ */
step('T17', function(){
  setDay(false, 'main2');
  delete state.today.vs;
  delete state.today.machiko;
  state.today.chStart = 12345;
  state.today.doneMain = [true, true, true, true, true];
  state.today.doneMain2 = [true];
  ensureToday();
  ok('T17-1 押し始めた クエスト②は きょうそう あり', state.today.vs.main2 === true);
  ok('T17-2 おわった クエスト①も きょうそう あり', state.today.vs.main === true);
  ok('T17-3 まだの おやすみクエストは あとで聞く', state.today.vs.after === undefined);
  ok('T17-4 チャレンジを始めていた日は ふつうの日', state.today.machiko === false);
  render();
  ok('T17-5 確認画面を出さず 札の画面のまま', isOn('scrMain2'));
  eq('T17-6 クエスト②は4枚のまま', main2TaskList().length, 4);
  setDay(false, 'main');
  var _confirm = window.confirm;
  window.confirm = function(){ return true; };
  click($('btnToggleRest'));
  window.confirm = _confirm;
  ok('T17-7 休日⇄平日の切替で やり直すクエストは 聞き直す', state.today.vs.main === undefined);
});

/* T18 押しまちがいから戻る道（v33査読の指摘1） */
step('T18a', function(){
  setDay(false, 'main2', 'ask');
  state.today.vs.main = true;
  click($('btnVsNo'));
  ok('T18-1 クエスト②で いいえ を押した', state.today.vs.main2 === false);
  tapFull('main2', 'main2Cards', 2);           /* ぷちゲームを1枚押してから気づいた */
  click($('btnReaskVs'));
  ok('T18-2 聞き直すと 確認画面が出る', isOn('scrVsAsk'));
  ok('T18-3 クエスト①の こたえは 消えない', state.today.vs.main === true);
  ok('T18-4 押した札は 消えない', state.today.doneMain2[2] === true);
  click($('btnVsYes'));
  eq('T18-5 こんどは 2れつ', rowLen('main2Cards', 0), 2);
});
step('T18b', function(){
  setDay(false, 'main');
  state.today.machiko = true;
  state.today.doneMorning = [1, 1, 1, 1, 1, 1, 1, 1, 1];
  state.today.win = { morning: 'sora' };
  var _confirm = window.confirm, _alert = window.alert, alerted = 0;
  window.confirm = function(){ return true; };
  window.alert = function(){ alerted++; };
  click($('btnToggleMachiko'));
  ok('T18-6 まちこ先生の日 → ふつうの日 へ戻せる', state.today.machiko === false);
  eq('T18-7 クエスト②は4枚に戻る', main2TaskList().length, 4);
  ok('T18-8 朝の記録と かちは 消えない', state.today.doneMorning[0] === 1 && winnerOf('morning') === 'sora');
  state.today.doneMain2 = [true];
  click($('btnToggleMachiko'));
  eq('T18-9 クエスト②を押しはじめたら 切り替えない（注意文）', alerted, 1);
  ok('T18-10 ふつうの日のまま', state.today.machiko === false);
  window.confirm = _confirm; window.alert = _alert;
});

/* T19 シンカリオンの追加と、再生中のチャンネル選び直し（v34・2026-10-14 しげ指示） */
step('T19a', function(){
  var names = [], i;
  for (i = 0; i < VIDEO_SOURCES.main.length; i++) names.push(VIDEO_SOURCES.main[i].name);
  eq('T19-1 どうがタイムのチャンネルの並び', names.join('|'), 'むしおかだいき|シンカリオン|おさるのジョージ|ひよりの むしにっき|かんのんざきの はくぶつかん|さかなクン|でんじろうせんせい|ものが できるまで|どうぶつ きそうてんがい|マディの かがく（えいご）|リスの アスレチック');
  eq('T19-2 シンカリオンは再生リストのID', VIDEO_SOURCES.main[1].id, 'PLhWipIfRhqz287Ri53YFJWWiGn5f1xfwb');
  /* 本数は毎朝の便で増減する（見られない動画を外す）ので「1本以上」で見る */
  ok('T19-3 シンカリオンの動画が一覧に入っている', bakedItemsOf(1, VIDEO_SOURCES.main[1].id).length >= 1,
     bakedItemsOf(1, VIDEO_SOURCES.main[1].id).length);
  setDay(false, 'video1');
  state.today.endAt = null;
  setChosenSrc(1, -1);
  render();
  var withItems = 0;
  for (i = 0; i < VIDEO_SOURCES.main.length; i++) { if (bakedItemsOf(1, VIDEO_SOURCES.main[i].id).length) withItems++; }
  /* v44で足した4つは、毎朝の便が動画を取ってくるまで 一覧が空＝えらぶ画面に出ない。数は「動画のあるチャンネル」と同じ */
  ok('T19-4 えらぶ画面のボタン＝動画のあるチャンネルの数（4つ以上）', nlen('vidPickBtns') === withItems && withItems >= 4, nlen('vidPickBtns') + '/' + withItems);
  eq('T19-5 2つめは シンカリオン', nth('vidPickBtns', 1), 'シンカリオン');
});
step('T19b', function(){
  var reloads = 0, _rp = reloadPage;
  reloadPage = function(){ reloads++; };
  setDay(false, 'video1');
  state.today.endAt = null;
  setChosenSrc(1, -1);
  render();
  click($('vidPickBtns').childNodes[1]);
  eq('T19-6 スタート前に選ぶと シンカリオンが選ばれる', chosenSrc(1), 1);
  eq('T19-7 スタート前は 読み直さない', reloads, 0);
  var endAt = Date.now() + 10 * 60000;
  state.today.endAt = endAt;
  state.vidSkips = 3;
  save();
  render();
  setBigVid(true);   /* 試験では枠を作らない（無音化）ので、再生中の大画面を手で立てておく */
  click($('btnVidChan'));
  eq('T19-8 再生中の「チャンネル」で読み直す', reloads, 1);
  eq('T19-9 選んでいたチャンネルは いったん消える', chosenSrc(1), -1);
  render();
  ok('T19-10 読み直したあとは えらぶ画面', $('vidPickWrap').style.display === 'block', $('vidPickWrap').style.display);
  ok('T19-11 大画面ではない', document.body.className.indexOf('bigvid') < 0, document.body.className);
  eq('T19-12 時間は そのまま すすむ', txt('vidPickNote'), 'じかんは そのまま すすむよ。');
  eq('T19-13 終わり時刻は変わらない', state.today.endAt, endAt);
  click($('vidPickBtns').childNodes[0]);
  eq('T19-14 別のチャンネルを選び直せる', chosenSrc(1), 0);
  eq('T19-15 選び直したら読み直して再生へ', reloads, 2);
  eq('T19-16 飛ばした数は0に戻る', state.vidSkips, 0);
  eq('T19-17 その日の開始位置から', state.today.vidCur,
     startIndexForToday(bakedForKind(1).items.length, 1));
  eq('T19-18 終わり時刻は変わらない（選び直しても のびない）', state.today.endAt, endAt);
  setDay(false, 'video2');
  state.today.endAt = null;
  setChosenSrc(2, -1);
  render();
  var withP = 0, pi;
  for (pi = 0; pi < VIDEO_SOURCES.petit.length; pi++) { if (bakedItemsOf(2, VIDEO_SOURCES.petit[pi].id).length) withP++; }
  ok('T19-19 ねるまえタイムのチャンネル＝動画のあるチャンネルの数（2つ以上）', nlen('vidPickBtns') === withP && withP >= 2, nlen('vidPickBtns') + '/' + withP);
  reloadPage = _rp;
});

/* T20 「どれを みる？」画面は絵だけ＝題名（漢字入り）を出さない（v36・2026-10-15 しげ裁定「Bで」） */
step('T20', function(){
  /* どうがタイムの2つめ（シンカリオン）を選んだ状態にする＝題名がすべて漢字入りのチャンネル */
  setChosenSrc(1, 1);
  vidBaked = bakedForKind(1);
  openPick();
  var g = $('pickGrid');
  var items = g.querySelectorAll('.pickItem');
  eq('T20-1 動画の数だけ 絵が並ぶ', items.length, vidBaked.items.length);
  eq('T20-2 どの札にも 絵がある', g.querySelectorAll('.pickItem img').length, vidBaked.items.length);
  eq('T20-3 題名の文字は 1つも出ない', (g.textContent || '').replace(/\s/g, ''), '');
  ok('T20-4 試験の前提＝題名には漢字が入っている', /[\u4e00-\u9fff]/.test(vidBaked.items.map(function(x){ return x.t; }).join('')));
  $('ovPick').className = 'ov';
});

/* T21 どうがタイムに「おさるのジョージ」（v37・2026-10-27 しげ指示＝指定の1本 zWXHkTywWks を入れる） */
step('T21', function(){
  var g = VIDEO_SOURCES.main[2], items, ids = [], i;
  eq('T21-1 3つめは おさるのジョージ', g && g.name, 'おさるのジョージ');
  eq('T21-2 公式チャンネルの投稿一覧のID', g && g.id, 'UUFpGG2WBt673bR-ISOHs4kQ');
  items = bakedItemsOf(1, g.id);
  for (i = 0; i < items.length; i++) ids.push(items[i].id);
  ok('T21-3 しげ指定の1本が一覧に入っている', ids.indexOf('zWXHkTywWks') >= 0, ids.length);
  ok('T21-4 ほかの話も入っている（1本だけの一覧ではない）', items.length >= 2, items.length);
  setDay(false, 'video1');
  state.today.endAt = null;
  setChosenSrc(1, -1);
  render();
  eq('T21-5 えらぶ画面の3つめのボタン', nth('vidPickBtns', 2), 'おさるのジョージ');
});

/* T23 外した4つ（v46・2026-12-18 しげ指示「ハムスターラブ、もりこんにゃく、けいのチャンネル、ハムスターきなこをすべて外す」）
   v38 で足し v44 で ねるまえタイムだけにしたハムスターの2つも、ここで外れた。 */
step('T23', function(){
  var GONE = [['UUgsG2x5F-SfVYiqTD_f9x2Q', 'ハムスター きなこ'], ['UU90WnD9GRfSbrCvzC2aVNNw', 'ハムスター ラブ'],
              ['UUO_zIRIcbIeV9jC2CJ2OAMQ', 'もりこんにゃく'], ['UU6cXcs9jEmAx9qPx6ubWWkg', 'けいのちゃんねる']];
  var kinds = [[1, 'main', 'どうがタイム'], [2, 'petit', 'ねるまえタイム']], a, b, j, src, found, btns;
  for (a = 0; a < kinds.length; a++) {
    src = VIDEO_SOURCES[kinds[a][1]];
    for (b = 0; b < GONE.length; b++) {
      found = -1;
      for (j = 0; j < src.length; j++) { if (src[j].id === GONE[b][0] || src[j].name === GONE[b][1]) found = j; }
      ok('T23-' + kinds[a][2] + '-' + GONE[b][1] + ' 表に無い', found < 0, found);
    }
    /* 一覧（VIDEO_LISTS）に前の動画が残っていても、えらぶ画面には出ない */
    setDay(false, kinds[a][0] === 1 ? 'video1' : 'video2');
    state.today.endAt = null;
    setChosenSrc(kinds[a][0], -1);
    render();
    btns = [];
    for (j = 0; j < nlen('vidPickBtns'); j++) btns.push(nth('vidPickBtns', j));
    for (b = 0; b < GONE.length; b++) {
      ok('T23-' + kinds[a][2] + ' えらぶ画面に ' + GONE[b][1] + ' が出ない', btns.indexOf(GONE[b][1]) < 0, btns.join('|'));
    }
    eq('T23-' + kinds[a][2] + ' 札の列（4つ以上は2列・7つ以上は3列）', $('vidPickBtns').className,
       btns.length >= 7 ? 'three' : (btns.length >= 4 ? 'two' : ''));
  }
  /* 選ぶと そのチャンネルが選ばれる（ねるまえタイムの1つめ＝たっつんTV） */
  click($('vidPickBtns').childNodes[0]);
  eq('T23-ねるまえタイム 1つめを押すと たっつんTV', chosenSrc(2) >= 0 ? sourcesFor(2)[chosenSrc(2)].name : '(なし)', 'たっつんTV');
});

/* T22 ワークの「あとで」＝おやすみクエストへ まわす（v37・2026-10-27 しげ指示） */
function workIdx(list){
  var i;
  for (i = 0; i < list.length; i++) { if (list[i].t === 'ワークを する') return i; }
  return -1;
}
step('T22', function(){
  var base = state.settings.afterTasks.length, wi;
  /* 平日・ふつうの日のクエスト② */
  setDay(false, 'main2');
  state.today.machiko = false;
  render();
  wi = workIdx(main2TaskList());
  ok('T22-1 クエスト②に ワークの札がある', wi >= 0, wi);
  CONFIRMLOG = [];
  ANSWER = false;   /* 2つめのボタン＝あとで */
  tap('main2Cards', wi, 'sora');
  eq('T22-2 ワークを押すと2択を聞く', CONFIRMLOG[0], 'ワークは どうする？');
  ok('T22-3 あとで でも クエスト②の札は できた', state.today.doneMain2[wi] === true);
  eq('T22-4 あとで の しるし', state.today.workLater, true);
  ok('T22-5 札の見た目は「ワークは あとで」', (cardAt('main2Cards', wi, 'sora').textContent || '').indexOf('ワークは あとで') >= 0,
     cardAt('main2Cards', wi, 'sora').textContent);
  eq('T22-6 おやすみクエストの札が1枚ふえる', tasksOf('after').length, base + 1);
  eq('T22-7 ふえた札は さいご＝ワーク', tasksOf('after')[base].t, 'ワークを する');
  ok('T22-8 ほかの札の並びは変わらない', tasksOf('after')[0] === state.settings.afterTasks[0]);
  ok('T22-9 どうがタイムは へらない', rewardMinToday() === state.settings.rewardMin, rewardMinToday());
  ok('T22-10 はなまるの画面で しらせる', JSON.stringify(celeb1Contents().lines).indexOf('ワークは おやすみクエストで') >= 0);
  /* とりけし→あとで の しるしも消える */
  ANSWER = true;
  tap('main2Cards', wi, 'sora');
  ok('T22-11 とりけすと できたが もどる', !state.today.doneMain2[wi]);
  eq('T22-12 とりけすと あとで の しるしも消える', state.today.workLater, false);
  eq('T22-13 おやすみクエストの札も もとの数', tasksOf('after').length, base);
  /* できた を選んだ日 */
  ANSWER = true;
  tap('main2Cards', wi, 'sora');
  ok('T22-14 できた を選ぶと できた', state.today.doneMain2[wi] === true);
  eq('T22-15 できた の日は ふえない', tasksOf('after').length, base);
  /* おやすみクエスト＝ふえた札まで ぜんぶ やらないと すすまない */
  setDay(false, 'after');
  state.today.workLater = true;
  save(); render();
  eq('T22-16 おやすみクエストの画面に ふえた札が出る', rowsOf('afterCards').length, base + 1);
  ANSWER = true;
  for (var i = 0; i < base; i++) tapFull('after', 'afterCards', i);
  eq('T22-17 ワークが のこっていると すすまない', state.today.phase, 'after');
  CONFIRMLOG = [];
  tap('afterCards', base, 'sora');
  eq('T22-18 おやすみクエストの ワークは2択を聞かない', CONFIRMLOG.length, 0);
  eq('T22-19 ワークまで おわると つぎへ', state.today.phase, 'celeb2');
  /* パパと きょうそう のとき＝パパにも おなじ札がある（札の数は 両方 おなじ） */
  ok('T22-20 パパの列にも ふえた札', cardAt('afterCards', base, 'papa') !== cardAt('afterCards', base, 'sora'));
  /* 休日のクエストでも 同じ2択 */
  setDay(true, 'main');
  wi = workIdx(mainTaskList());
  ok('T22-21 休日にも ワークの札がある', wi >= 0, wi);
  CONFIRMLOG = [];
  ANSWER = false;
  tap('mainCards', wi, 'sora');
  eq('T22-22 休日も2択を聞く', CONFIRMLOG[0], 'ワークは どうする？');
  eq('T22-23 休日も あとで の しるし', state.today.workLater, true);
  /* まちこ先生の日は ワークの札が無い＝ふえない */
  setDay(false, 'main2');
  state.today.machiko = true;
  render();
  eq('T22-24 まちこせんせいの ひは ワークの札なし', workIdx(main2TaskList()), -1);
  eq('T22-25 まちこせんせいの ひは ふえない', tasksOf('after').length, base);
  ANSWER = true;
});

/* ============================================================
   T24 v39（2026-11-11 しげ指示）
   ①クエスト①に「せいふくを ハンガーに かける」
   ②朝のクエスト（平日・休日）に「ぬいだ ふくを せんたくかごに」
   ============================================================ */
step('T24', function(){
  var mt = DEFAULT_SETTINGS.morningTasks, mr = DEFAULT_SETTINGS.morningTasksRest,
      m1 = DEFAULT_SETTINGS.mainTasks, ho = DEFAULT_SETTINGS.holidayTasks, i, n;
  eq('T24-1 RENRAKU の位置は れんらくちょう', mt[RENRAKU] && mt[RENRAKU].t, 'れんらくちょうを かく');
  eq('T24-2 平日の朝 4枚目は ぬいだ ふく', mt[3] && mt[3].t, 'ぬいだ ふくを せんたくかごに');
  eq('T24-3 その前は おきがえ', mt[2] && mt[2].t, 'おきがえ');
  eq('T24-4 休日の朝 3枚目は ぬいだ ふく', mr[2] && mr[2].t, 'ぬいだ ふくを せんたくかごに');
  eq('T24-5 クエスト① 4枚目は ハンガー', m1[3] && m1[3].t, 'せいふくを ハンガーに かける');
  eq('T24-6 その前は せんたくもの', m1[2] && m1[2].t, 'せんたくものを だす');
  n = 0;
  for (i = 0; i < ho.length; i++) { if (ho[i].t === 'せいふくを ハンガーに かける') n++; }
  eq('T24-7 休日のクエストには ハンガーを足さない（クエスト①だけの指示）', n, 0);
  /* 画面に出るか（平日の朝・休日の朝・クエスト①） */
  setDay(false, 'morning');
  ok('T24-8 平日の朝の画面に ぬいだ ふく', txt('morningCards').indexOf('ぬいだ ふくを せんたくかごに') >= 0);
  eq('T24-14 9枚の平日の朝は 行を つめる', $('morningCards').className, 'cards dense');
  setDay(true, 'morning');
  ok('T24-9 休日の朝の画面に ぬいだ ふく', txt('morningCards').indexOf('ぬいだ ふくを せんたくかごに') >= 0);
  eq('T24-15 5枚の休日の朝は つめない', $('morningCards').className, 'cards');
  setDay(false, 'main');
  ok('T24-10 クエスト①の画面に ハンガー', txt('mainCards').indexOf('せいふくを ハンガーに かける') >= 0);
  /* 新しい札も ふつうに押せて、ぜんぶ押すと先へ進む */
  setDay(false, 'morning', 'solo');
  tap('morningCards', 3, 'sora');
  ok('T24-11 ぬいだ ふく を押すと できた', state.today.doneMorning[3] === true);
  setDay(false, 'main', 'solo');
  tap('mainCards', 3, 'sora');
  ok('T24-12 ハンガー を押すと できた', state.today.doneMain[3] === true, 'doneMain=' + JSON.stringify(state.today.doneMain));
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T24-13 クエスト①を ぜんぶ押すと クエスト②へ', state.today.phase, 'main2');
});

/* =========================================================
   T25 v40（2026-11-11 しげ指示）
   「設定のおうちのひと用の計算をなくして、「おとなのひと」ボタンの長押しで入れるようにして。（他のアプリと同じ仕様）」
   時計は にせもの に差し替えて、押した瞬間・離した・1.2秒たった を順に確かめる
   ========================================================= */
step('T25', function(){
  var gb = $('btnGear'), pend = [], ev, immediate = window.setTimeout, origClear = window.clearTimeout;
  function fire(type){
    var e = document.createEvent('Event');
    e.initEvent(type, true, true);
    gb.dispatchEvent(e);
    return e;
  }
  function runPending(){
    var i;
    for (i = 0; i < pend.length; i++) { if (!pend[i].dead && !pend[i].done) { pend[i].done = true; pend[i].f(); } }
  }
  function live(){
    var i, n = 0;
    for (i = 0; i < pend.length; i++) { if (!pend[i].dead && !pend[i].done) n++; }
    return n;
  }
  eq('T25-1 ボタンの文字は おとなのひと（ながおし）', gb && gb.textContent, 'おとなのひと（ながおし）');
  ok('T25-2 計算の関門の画面が無い', $('ovQuiz') === null && $('quizA') === null && $('quizOk') === null);
  ok('T25-3 計算の関門の関数が無い', typeof openQuiz === 'undefined' && typeof holdStart === 'function');
  window.setTimeout = function(f, ms){ pend.push({ f: f, ms: ms }); return pend.length; };
  window.clearTimeout = function(id){ if (pend[id - 1]) pend[id - 1].dead = true; };
  try {
    hideOverlays();
    /* 指で押す → 離す（短い押し）＝入らない */
    ev = fire('touchstart');
    eq('T25-4 押した瞬間は まだ設定に入らない', $('ovSettings').className, 'ov');
    eq('T25-5 待つ時間は 1.2秒', pend.length && pend[pend.length - 1].ms, 1200);
    ok('T25-6 指の長押しで 文字選択・拡大鏡を出さない（既定の動きを止める）', ev.defaultPrevented === true);
    ok('T25-7 押した手ごたえ（press）を付けない', (' ' + gb.className + ' ').indexOf(' press ') < 0, 'class=' + gb.className);
    fire('touchend');
    eq('T25-8 すぐ離すと 待ちを取り消す', live(), 0);
    runPending();
    eq('T25-9 短い押しでは 設定に入らない', $('ovSettings').className, 'ov');
    /* 指をずらす＝取り消し */
    fire('touchstart'); fire('touchmove'); runPending();
    eq('T25-10 押したまま ずらすと 入らない', $('ovSettings').className, 'ov');
    /* 1.2秒 押しつづける＝入る */
    fire('touchstart'); runPending();
    eq('T25-11 1.2秒 押しつづけると 設定に入る', $('ovSettings').className, 'ov on');
    hideOverlays();
    /* マウス（パソコンで見るとき）も同じ */
    fire('mousedown'); fire('mouseleave'); runPending();
    eq('T25-12 マウスで押して外へ出ると 入らない', $('ovSettings').className, 'ov');
    fire('mousedown'); runPending();
    eq('T25-13 マウスの長押しでも 設定に入る', $('ovSettings').className, 'ov on');
    fire('mouseup');
    hideOverlays();
    /* 短く2回 押しても 入らない（待ちが重ならない） */
    pend = [];
    fire('touchstart'); fire('touchstart'); fire('touchend'); runPending();
    eq('T25-14 2回 押しても 待ちは重ならず 入らない', $('ovSettings').className, 'ov');
    /* どうがの画面では出さない（右上の「おしまいに する」と重なるため） */
    showScreen('scrVideo');
    eq('T25-15 どうがの画面では おとなのひと を出さない', gb.style.display, 'none');
    showScreen('scrMain');
    eq('T25-16 ほかの画面に戻ると また出る', gb.style.display, '');
  } finally {
    window.setTimeout = immediate;
    window.clearTimeout = origClear;
    hideOverlays();
  }
});

/* ============================================================
   T26 ずかんの つながり（v41・6本 共通の zlink.js＝window.ZL）
   v45＝108ひき（前の54＋足した54）を なかま5つ（ZL.CATS）で きりかえる。ページめくりは やめた
   設計＝AI_Operating_Vault 30_generated/reports/okaeri_shared_zukan_design_20261202.html（案A）
   本当の集め場へは送らない＝つなぐ試験は ZL.jsonp を作り物に差し替える
   ============================================================ */
step('T26', function(){
  var ZLx = window.ZL, r, i, k, a, ps, old12 = [], keepZ = state.zukan, keepZl = state.zl, keepOn = state.zlOn;
  var n44 = 0, nOther = 0, total = 0, got = 0, slots, calls = [], realJsonp, ev, pop = 0;
  var cats, cn = [], cur = 0, btns, bad = [], old54, seen = {}, j, d, WANT_CAT = [26, 35, 27, 12, 8];
  ok('T26-0 共通の部品（ZL）が読みこまれている', !!(ZLx && ZLx.selfTest && ZLx.VERSION === 4));
  if (!ZLx) return;
  /* ZL の自己点検を取り込む（通信は しない 作り物の doc と 時計で動く） */
  r = ZLx.selfTest();
  T.pass += r.pass;
  for (i = 0; i < r.lines.length; i++) { T.fail++; T.log.push(r.lines[i]); }
  eq('T26-1 ZL.selfTest の FAIL は0（PASS=' + r.pass + '）', r.fail, 0);
  /* P10 パソコンの検査からは 集め場へ 何も送らない */
  eq('T26-2 パソコンの検査では 集め場への差し込みが0件', document.querySelectorAll('script[src*="script.google.com"]').length, 0);
  ok('T26-3 開いたときに つなぎにいき、パソコンは つながない端末と出る', ZLx.stat.indexOf('つながない') === 0, ZLx.stat);
  try {
    for (i = 0; i < ZUKAN.length; i++) old12.push(ZUKAN[i].id);
    /* P4 おかえりの12ひきを持つ作り物の記録で開く */
    state.zukan = old12.slice(0); state.zl = null;
    a = zkList();
    for (i = 0; i < a.length; i++) { if (zkGot(a[i].id)) { if (i < 44) n44++; else nOther++; } }
    eq('T26-4 ずかんは 108ひき（44種＋そのほか64）', a.length, 108);
    eq('T26-5 12ひきのうち10ぴきは 44種の側で色', n44, 10);
    eq('T26-6 2ひきは そのほか の側で色', nOther, 2);
    ok('T26-7 そのほか で色なのは かぶとむし と エレファスゾウカブト', zkGot('kabutomushi') && zkGot('erefasu_zoukabuto'));
    eq('T26-8 端末の記録は 旧い記号のまま（書き換えない）', state.zukan.join(','), old12.join(','));
    /* 画面＝なかま5つ・全部で108枠・色の枠は12 */
    state.today.phase = 'zukan'; state.today.newBug = null; state.today.bugShown = true;
    render();
    cats = ZLx.CATS;
    btns = $('zkCats').childNodes;
    ok('T26-9 なかまの ボタンは5つ・さいしょは カブトムシ', btns.length === 5 && cats.length === 5 && zkCat === 'kabuto' && btns[0].className === 'zkCat cur', btns.length + '・' + zkCat);
    for (k = 0; k < cats.length; k++) {
      zkCat = cats[k][0]; buildZukan(null, null);
      slots = $('zkGrid').childNodes;
      total += slots.length;
      cn.push(slots.length);
      j = 0;
      for (i = 0; i < slots.length; i++) { if ((' ' + slots[i].className + ' ').indexOf(' got ') >= 0) { got++; j++; } }
      cur = 0;
      for (i = 0; i < btns.length; i++) { if ((' ' + btns[i].className + ' ').indexOf(' cur ') >= 0) cur++; }
      if (cur !== 1 || btns[k].className !== 'zkCat cur') bad.push(cats[k][0] + ':しるしが ちがう');
      if (btns[k].childNodes[0].textContent !== cats[k][1]) bad.push(cats[k][0] + ':なまえが ちがう ' + btns[k].childNodes[0].textContent);
      if (btns[k].childNodes[1].textContent !== j + '／' + WANT_CAT[k]) bad.push(cats[k][0] + ':数が ちがう ' + btns[k].childNodes[1].textContent);
      if (slots.length > 36) bad.push(cats[k][0] + ':1画面の ます目（よこ9×たて4）を こえる ' + slots.length);
    }
    eq('T26-10 画面の枠は ぜんぶで108', total, 108);
    eq('T26-10b なかま5つの数は 26・35・27・12・8', cn.join(','), WANT_CAT.join(','));
    eq('T26-10c なかまの ボタン＝なまえ・もっている数／なかまの数・えらんだ しるしは1つ', bad.join('|'), '');
    eq('T26-11 色の枠は12', got, 12);
    ok('T26-12 数の表示も108', txt('zkMsg').indexOf('12／108') >= 0, txt('zkMsg'));
    ok('T26-13 44種の絵は img/z・そのほかは img/zo（なまえは ZL.nameOf）', a[0].f === 'img/z/herakuresu_ookabuto' && a[44].f === 'img/zo/kabutomushi' && a[44].name === 'かぶとむし');
    zkCat = 'kabuto'; buildZukan(null, null);
    slots = $('zkGrid').childNodes;
    ok('T26-14 まだの虫は CSS で黒くする（sil）・持っている虫は そのまま', slots[3].childNodes[0].className === 'sil' && slots[0].childNodes[0].className === '', slots[3].childNodes[0].className + '|' + slots[0].childNodes[0].className);
    ok('T26-15 ページめくり（まえ・つぎ）は もう無い', $('zkPrev') === null && $('zkNext') === null && $('zkPage') === null);
    click($('zkCats').childNodes[1]);
    ok('T26-16 なかまの ボタンを押すと その なかまだけ ならぶ（クワガタ35）', zkCat === 'kuwagata' && nlen('zkGrid') === 35 && $('zkCats').childNodes[1].className === 'zkCat cur' && $('zkCats').childNodes[0].className === 'zkCat', zkCat + '・' + nlen('zkGrid'));
    click($('zkCats').childNodes[4]);
    ok('T26-17 さいごの なかま（そのほか8）', zkCat === 'hoka' && nlen('zkGrid') === 8 && $('zkCats').childNodes.length === 5, zkCat + '・' + nlen('zkGrid'));
    state.today.phase = 'zukan'; render();
    eq('T26-17b ずかんを 開き直すと さいしょの なかま（カブトムシ）', zkCat, 'kabuto');

    /* Z7 つぎの虫＝自前の12ひきの並びで 全体で まだの虫（控えの虫は とばす） */
    for (i = 0; i < 12; i++) {
      state.zukan = ['kabuto', 'nokogiri'];
      state.zl = { gen: 0, ids: ZLx.mapOld('okaeri', ['miyama', 'ookuwa', 'kokuwa', 'hirata', 'nijiiro', 'hercules', 'caucasus', 'elephas', 'giraffa']) };
      state.lastBugDate = '';
      r = awardBugIfNeeded();
      if (r !== 'atlas') break;
    }
    eq('T26-18 つぎの虫は ほかのアプリで見つけた虫を とばす（12回とも のこりの1ぴき）', r, 'atlas');
    eq('T26-19 記録へは 旧い記号のまま入れる', state.zukan[state.zukan.length - 1], 'atlas');
    /* 自前の12ひきが 全体で そろったら 全体で まだの 共通の虫（ZL.ALLOW の並びの さいしょ） */
    state.zukan = old12.slice(0); state.zl = null; state.lastBugDate = '';
    r = awardBugIfNeeded();
    eq('T26-20 自前の12ひきが そろったら 全体で まだの 共通の虫から', r, 'neputyuun_ookabuto');
    eq('T26-21 その虫は 共通の記号で記録', state.zukan[state.zukan.length - 1], 'neputyuun_ookabuto');
    ok('T26-22 その虫も 色になる', zkGot('neputyuun_ookabuto') && zukanCount() === 13, zukanCount());
    /* 全体で まだが0＝今までどおり 止まる */
    state.zukan = old12.slice(0); state.zl = { gen: 0, ids: ZLx.ALLOW.slice(0) }; state.lastBugDate = '';
    r = awardBugIfNeeded();
    eq('T26-23 全体で そろったら もらえない（今までどおり 止まる）', r, null);
    eq('T26-24 そのとき 記録は 変えない', state.zukan.length, 12);
    eq('T26-25 そのとき 日付も 進めない', state.lastBugDate, '');
    ok('T26-26 全体で そろったら ずかん かんせい（108／108）', zukanDone() === true && zukanCount() === 108);
    state.today.phase = 'zukan'; state.today.newBug = null; state.today.bugShown = true;
    render();
    ok('T26-27 かんせいの ことば', txt('zkMsg').indexOf('かんせい') >= 0, txt('zkMsg'));
    /* ZL が無いときは 今までの12ひきで動く */
    window.ZL = undefined; ZK_LIST = null;
    state.zukan = ['kabuto', 'nokogiri']; state.zl = null; state.lastBugDate = '';
    r = awardBugIfNeeded();
    ok('T26-28 ZL が無くても 自前の12ひきから もらえる', !!r && old12.indexOf(r) >= 0 && r !== 'kabuto' && r !== 'nokogiri', r);
    eq('T26-29 ZL が無いとき ずかんは12ひき', zkList().length, 12);
    state.today.phase = 'zukan'; state.today.newBug = null; state.today.bugShown = true;
    render();
    ok('T26-29b ZL が無いとき なかまの ボタンは出さず 12ひきを ぜんぶ ならべる', nlen('zkGrid') === 12 && nlen('zkCats') === 0 && $('zkCats').style.display === 'none', nlen('zkGrid') + '・' + nlen('zkCats'));
    window.ZL = ZLx; ZK_LIST = null;
    /* きょうの虫の なかまを出す（旧い記号 miyama → miyama_kuwagata＝クワガタ） */
    state.zukan = ['kabuto', 'nokogiri', 'miyama']; state.zl = null;
    state.today.newBug = 'miyama'; state.today.bugShown = false; state.today.phase = 'zukan';
    render();
    ok('T26-30 きょうの虫の なかまを出す（クワガタ）', zkCat === 'kuwagata' && nlen('zkCats') === 5 && $('zkCats').style.display !== 'none', zkCat);
    slots = $('zkGrid').childNodes;
    for (i = 0; i < slots.length; i++) { if ((' ' + slots[i].className + ' ').indexOf(' pop ') >= 0) pop++; }
    eq('T26-31 きょうの虫の枠が1つ ふくらむ', pop, 1);
    /* 控えにある虫は色＋大きな絵の文 */
    state.zukan = ['kabuto']; state.zl = { gen: 0, ids: ['kanabun'] };
    ok('T26-32 控えにある虫は色・ない虫は かげえ', zkGot('kanabun') && !zkGot('gengorou'));
    onZukanTap(zkIndexOf('kanabun'));
    ps = $('bugBigNote').getElementsByTagName('p');
    ok('T26-33 控えの虫を押すと かいせつ3ぎょう＋「ほかの アプリで みつけたよ。」（v42）', ps.length === 4 && ps[0].textContent === '・' + ZLx.descOf('kanabun')[0] && ps[2].textContent === '・' + ZLx.descOf('kanabun')[2] && ps[3].textContent === 'ほかの アプリで みつけたよ。' && txt('bugBigName') === 'カナブン', ps.length + '・' + txt('bugBigNote'));
    onZukanTap(zkIndexOf('kabutomushi'));
    ps = $('bugBigNote').getElementsByTagName('p');
    ok('T26-33b 自分で見つけた虫は かいせつ3ぎょうだけ（そのほか の かぶとむしも）', ps.length === 3 && ps[0].textContent === '・' + ZLx.descOf('kabutomushi')[0], ps.length + '・' + txt('bugBigNote'));
    window.ZL = undefined; ZK_LIST = null;
    onZukanTap(0);
    ps = $('bugBigNote').getElementsByTagName('p');
    ok('T26-33c ZL が無いときは 自前の note の 1ぎょう', ps.length === 1 && ps[0].textContent === ZUKAN[0].note, ps.length + '・' + txt('bugBigNote'));
    window.ZL = ZLx; ZK_LIST = null;
    onZukanTap(zkIndexOf('gengorou'));
    ok('T26-34 まだの虫の大きな絵も 黒くする', $('bugBigImg').className === 'bugBig sil', $('bugBigImg').className);
    $('ovBug').className = 'ov';
    /* Z9 大人の画面＝版と ずかんの つながり */
    state.zlOn = undefined;
    openSettings();
    ok('T26-35 大人の画面に 版と ずかんの つながり', txt('zlInfo').indexOf('v' + APP_VERSION + '・') === 0 && txt('zlInfo').indexOf('ずかんの つながり ') > 0, txt('zlInfo'));
    eq('T26-36 つなぐ設定の既定は じどう', $('zlOn').value, 'auto');
    /* Z3 つなぐ場所（集め場の代わりに 作り物で受ける＝本当には送らない） */
    realJsonp = ZLx.jsonp;
    ZLx.jsonp = function(q, cb){ calls.push(q); cb({ ok: true, gen: 0, ids: { gengorou: ['chie', '2026-12-09'] } }, null); return 'x'; };
    try {
      $('zlOn').value = 'on';
      ev = document.createEvent('HTMLEvents'); ev.initEvent('change', true, true); $('zlOn').dispatchEvent(ev);
      eq('T26-37 この端末も を選ぶと 記録（state.zlOn）に保存', state.zlOn, true);
      ok('T26-38 保存の名前は アプリの記録の中（okaeriQuest_v1）', JSON.parse(localStorage.getItem(LS_KEY)).zlOn === true);
      eq('T26-39 設定を変えたら すぐ つなぐ', calls.length, 1);
      eq('T26-40 送るのは 区画・アプリ名・共通の記号だけ', calls[0], 'ns=main&op=add&app=okaeri&ids=kabutomushi');
      ok('T26-41 受け取った虫は 控えに入り 色になる', zkGot('gengorou') && state.zl.ids.indexOf('gengorou') >= 0);
      ok('T26-42 大人の画面の文が とどいた に変わる', txt('zlInfo').indexOf('とどいた') > 0, txt('zlInfo'));
      calls = []; state.lastBugDate = '';
      r = awardBugIfNeeded();
      ok('T26-43 虫を手に入れたとき つなぐ', !!r && calls.length === 1 && calls[0].indexOf('op=add') > 0, calls.join('|'));
      calls = []; hideOverlays();
      holdStart();
      eq('T26-44 大人の画面を開いたとき つなぐ', calls.length, 1);
    } finally {
      ZLx.jsonp = realJsonp;
    }
    eq('T26-45 試験のあとも 集め場への差し込みは0件', document.querySelectorAll('script[src*="script.google.com"]').length, 0);

    /* ---- v45 ずかんを 108ひきへ ---- */
    /* つなぐ設定を 既定へ戻し、集め場の入口も 作り物にする＝ここからの 試験は 本当の集め場へ 何も送らない */
    state.zlOn = undefined; calls = []; realJsonp = ZLx.jsonp;
    ZLx.jsonp = function(q, cb){ calls.push(q); return 'x'; };
    try {
    a = zkList(); bad = [];
    for (i = 0; i < a.length; i++) {
      if (a[i].id !== ZLx.ALLOW[i]) bad.push(i + ':並びが ちがう');
      if (a[i].f !== (i < 44 ? 'img/z/' : 'img/zo/') + a[i].id) bad.push(a[i].id + ':絵の登録');
      if (!a[i].name || a[i].name !== ZLx.nameOf(a[i].id) || a[i].name === a[i].id) bad.push(a[i].id + ':なまえ');
      d = ZLx.descOf(a[i].id);
      if (!d || d.length !== 3) bad.push(a[i].id + ':かいせつ');
      if (!zkCatOk(ZLx.catOf(a[i].id))) bad.push(a[i].id + ':なかま');
    }
    ok('T26-46 ずかんの並びは108・全部に 絵の登録と なまえと かいせつ3ぎょうと なかま', a.length === 108 && bad.length === 0, a.length + '・' + bad.slice(0, 5).join('|'));
    cn = [];
    for (k = 0; k < ZLx.CATS.length; k++) cn.push(zkCatIdx(ZLx.CATS[k][0]).length);
    eq('T26-47 なかま5つの数（26・35・27・12・8）', cn.join(','), '26,35,27,12,8');
    /* 古い記録（前の54ひきだけ＝自前の12ひき＋控えに 前の54）を読んでも 1ぴきも減らない */
    old54 = ZLx.ALLOW.slice(0, 54);
    state.zukan = old12.slice(0); state.zl = { gen: 0, ids: old54.slice(0) }; state.lastBugDate = '';
    n44 = 0;
    for (i = 0; i < old54.length; i++) { if (zkGot(old54[i])) n44++; }
    ok('T26-48 古い記録（前の54ひきだけ）を読んでも 1ぴきも減らない（54／108）', n44 === 54 && zukanCount() === 54 && zukanDone() === false && state.zukan.join(',') === old12.join(',') && state.zl.ids.length === 54, n44 + '・' + zukanCount());
    state.today.phase = 'zukan'; state.today.newBug = null; state.today.bugShown = true;
    render();
    ok('T26-49 そのときの見出しは 54／108・カブトムシは 12／26', txt('zkMsg').indexOf('54／108') >= 0 && $('zkCats').childNodes[0].childNodes[1].textContent === '12／26', txt('zkMsg') + '・' + txt('zkCats'));
    /* 前の54ひきが そろった状態から つぎの1ぴき＝dynastes_tityus。そこから54回で 108ひき全部 */
    r = awardBugIfNeeded();
    eq('T26-50 前の54ひきが そろったあとの つぎの1ぴきは dynastes_tityus', r, 'dynastes_tityus');
    bad = []; seen = {}; n44 = 0;
    for (k = 0; k < 54; k++) {
      if (k > 0) { state.lastBugDate = ''; r = awardBugIfNeeded(); }
      if (!r) { bad.push(k + ':もらえない'); break; }
      if (seen[r]) bad.push(r + ':2回め');
      seen[r] = true; n44++;
      if (r !== ZLx.ADD[k]) bad.push(r + ':並びが ZL.ADD と ちがう');
      if (state.zukan[state.zukan.length - 1] !== r) bad.push(r + ':記録に入らない');
      if (!zkGot(r)) bad.push(r + ':色に ならない');
      /* もらった時の演出＝その虫の なかまが開き、枠が1つ ふくらみ、なまえが出る。押すと 大きな絵＋なまえ＋3ぎょう */
      buildZukan(r, null);
      slots = $('zkGrid').childNodes; pop = 0; j = -1;
      for (i = 0; i < slots.length; i++) { if ((' ' + slots[i].className + ' ').indexOf(' pop ') >= 0) { pop++; j = i; } }
      if (pop !== 1) bad.push(r + ':ふくらむ枠が ' + pop);
      else if (slots[j].childNodes[0].getAttribute('src').indexOf('img/zo/' + r + '.png?v=') !== 0 || slots[j].childNodes[0].className !== '' || slots[j].childNodes[1].textContent !== ZLx.nameOf(r)) bad.push(r + ':枠の 絵か なまえ');
      if (zkCat !== ZLx.catOf(r)) bad.push(r + ':なかまが ちがう ' + zkCat);
      if (txt('zkMsg').indexOf('「' + ZLx.nameOf(r) + '」を みつけた！') < 0) bad.push(r + ':ことば ' + txt('zkMsg'));
      onZukanTap(zkIndexOf(r));
      ps = $('bugBigNote').getElementsByTagName('p');
      if (txt('bugBigName') !== ZLx.nameOf(r) || ps.length !== 3 || ps[0].textContent !== '・' + ZLx.descOf(r)[0] || ps[2].textContent !== '・' + ZLx.descOf(r)[2]) bad.push(r + ':大きな絵の なまえか かいせつ');
      if ($('bugBigImg').getAttribute('src').indexOf('img/zo/' + r + '.png?v=') !== 0 || $('bugBigImg').className !== 'bugBig') bad.push(r + ':大きな絵');
      $('ovBug').className = 'ov';
    }
    eq('T26-51 そこから54回で 足した54ひきを 1ぴきずつ もらう（絵・なまえ・かいせつ・演出）', bad.join('|'), '');
    ok('T26-52 54回で 108ひき全部（ずかん かんせい）', n44 === 54 && zukanCount() === 108 && zukanDone() === true && state.zukan.length === 12 + 54, n44 + '・' + zukanCount());
    state.lastBugDate = '';
    r = awardBugIfNeeded();
    ok('T26-53 そのあとは「全部そろった」＝もらえない・記録も日付も変えない', r === null && state.zukan.length === 66 && state.lastBugDate === '', r);
    state.today.phase = 'zukan'; state.today.newBug = null; state.today.bugShown = true;
    render();
    ok('T26-54 108ひきで かんせいの ことば（108／108）', txt('zkMsg').indexOf('108／108') >= 0 && txt('zkMsg').indexOf('かんせい') >= 0, txt('zkMsg'));
    /* 5つの なかまを順に開き、108ひき全部を押す＝なまえと 3ぎょうが出る */
    bad = []; total = 0;
    for (k = 0; k < ZLx.CATS.length; k++) {
      click($('zkCats').childNodes[k]);
      slots = $('zkGrid').childNodes;
      for (i = 0; i < slots.length; i++) {
        click(slots[i]); total++;
        ps = $('bugBigNote').getElementsByTagName('p');
        if ($('ovBug').className !== 'ov on' || txt('bugBigName') !== slots[i].childNodes[1].textContent || txt('bugBigName') === '？？？' || ps.length < 3) bad.push(ZLx.CATS[k][0] + i);
        $('ovBug').className = 'ov';
      }
    }
    ok('T26-55 なかま5つを順に開き 108ひき全部を押すと なまえと かいせつ3ぎょう', total === 108 && bad.length === 0, total + '・' + bad.slice(0, 5).join('|'));
    /* まだの わく＝今の見せ方のまま（かげえ・？？？・「まだ ひみつ！」。なまえも かいせつも 出さない） */
    state.zukan = old12.slice(0); state.zl = { gen: 0, ids: old54.slice(0) };
    zkCat = 'tokage'; buildZukan(null, null);
    slots = $('zkGrid').childNodes; bad = [];
    for (i = 0; i < slots.length; i++) {
      click(slots[i]);
      ps = $('bugBigNote').getElementsByTagName('p');
      if (slots[i].className !== 'zkSlot' || slots[i].childNodes[0].className !== 'sil' || slots[i].childNodes[1].textContent !== '？？？' || txt('bugBigName') !== '？？？' || ps.length !== 1 || $('bugBigImg').className !== 'bugBig sil') bad.push(i);
      $('ovBug').className = 'ov';
    }
    ok('T26-56 まだの わくは かげえ・？？？のまま（なまえと かいせつは 出ない）', slots.length === 12 && bad.length === 0, slots.length + '・' + bad.join(','));
    } finally {
      ZLx.jsonp = realJsonp;
    }
    eq('T26-57 v45 の試験は 集め場へ 何も送らない（つなぐ設定は 既定・入口は 作り物）', calls.length, 0);
    eq('T26-58 試験のあとも 集め場への差し込みは0件', document.querySelectorAll('script[src*="script.google.com"]').length, 0);
  } finally {
    state.zukan = keepZ; state.zl = keepZl; state.zlOn = keepOn; ZLx.busy = false; window.ZL = ZLx; ZK_LIST = null;
    save(); hideOverlays();
  }
});

/* ============================================================
   T27 v44（2026-12-12 しげ指示）
   ①チャンネルの入れかえ ②とびらと たっせいの画面を 画面いっぱいに ③まちこ先生の日の えらぶ画面を廃止
   ④パパに かつと ＋1ぷん ⑤ごはん→しょっきを かたづける ⑥おかえりタイムアタック（10ぷん）
   ⑦クエスト②の カウントダウン・7じまえ ＋1・8じすぎ マイナス（10ぷんは のこる）
   ⑧ねるまえタイム 5ふん ⑨おとなのひと の「がめんを みる」「いまの設定」
   ============================================================ */
function gohanIdx(list){
  var i;
  for (i = 0; i < list.length; i++) { if (list[i].walk) return i; }
  return -1;
}
step('T27a チャンネル', function(){
  var want = [['UUBYFb5Tynk3s7sy4KI8iJ8w', 'ひよりの むしにっき'], ['UUZR0VxkOib8Ude49P1F3Xiw', 'かんのんざきの はくぶつかん'],
              ['UUKUlE6-Ezy7CIe7PfKmIM5Q', 'さかなクン'], ['UUk5qA4dVD1vipi6veZ9hewQ', 'でんじろうせんせい']];
  var i, j, f, names = [];
  for (i = 0; i < want.length; i++) {
    f = '';
    for (j = 0; j < VIDEO_SOURCES.main.length; j++) { if (VIDEO_SOURCES.main[j].id === want[i][0]) f = VIDEO_SOURCES.main[j].name; }
    eq('T27-1 どうがタイムに ' + want[i][1], f, want[i][1]);
  }
  for (j = 0; j < VIDEO_SOURCES.main.length; j++) names.push(VIDEO_SOURCES.main[j].name);
  ok('T27-2 のりものタウンは入れていない', names.join('|').indexOf('のりもの') < 0, names.join('|'));
  names = [];
  for (j = 0; j < VIDEO_SOURCES.petit.length; j++) names.push(VIDEO_SOURCES.petit[j].name);
  eq('T27-3 ねるまえタイムの並び', names.join('|'), 'たっつんTV|でんじろうせんせい|まきたしゅうの こんちゅう|おしごとの とびら');
  eq('T27-4 ねるまえタイムは5ふん', state.settings.petitMin, 5);
});
step('T27b ごはん→しょっき', function(){
  var gi, card, bs;
  setDay(false, 'main2', 'solo');
  gi = gohanIdx(main2TaskList());
  ok('T27-10 ごはんの札がある', gi >= 0, gi);
  CONFIRMLOG = []; ANSWER = true;   /* たちあるかなかった */
  tap('main2Cards', gi, 'sora');
  ok('T27-11 まず2択が出る', CONFIRMLOG.length === 1 && CONFIRMLOG[0].indexOf('ごはんの とき') >= 0, CONFIRMLOG.join('|'));
  ok('T27-12 2択だけでは できたに ならない', !doneOf('main2')[gi]);
  ok('T27-13 こたえたことが記録される', state.today.walkAsked === true && state.today.walked === false);
  card = cardAt('main2Cards', gi, 'sora');
  bs = partBtns(card);
  eq('T27-14 中のボタンが1つ出る', bs.length, 1);
  ok('T27-15 そのボタンは しょっきを かたづける', bs[0] && bs[0].textContent.indexOf('しょっきを かたづける') >= 0, bs[0] && bs[0].textContent);
  ok('T27-16 中のボタンは ひらいている', card.innerHTML.indexOf('c-parts on') >= 0);
  CONFIRMLOG = [];
  click(bs[0]);
  ok('T27-17 しょっきを押すと できた', doneOf('main2')[gi] === true);
  eq('T27-18 2択は もう出ない', CONFIRMLOG.length, 0);
  /* とりけすと 2択から やり直し */
  ANSWER = true;
  tap('main2Cards', gi, 'sora');
  ok('T27-19 とりけすと まだに もどる', !doneOf('main2')[gi] && state.today.walkAsked === false);
  ANSWER = false;   /* たちあるいた */
  tap('main2Cards', gi, 'sora');
  ok('T27-20 たちあるいた が記録される', state.today.walked === true && state.today.walkAsked === true);
  eq('T27-21 どうがタイムは25ふん', rewardMinToday(), 25);
  /* 休日のごはんも同じ */
  setDay(true, 'main', 'solo');
  gi = gohanIdx(mainTaskList());
  ANSWER = true;
  tap('mainCards', gi, 'sora');
  bs = partBtns(cardAt('mainCards', gi, 'sora'));
  ok('T27-22 休日のごはんにも しょっきを かたづける', bs.length === 1 && bs[0].textContent.indexOf('しょっき') >= 0);
});
step('T27c おかえりタイムアタック', function(){
  var _nm = nowMs, base = 1000000000, off = 0;
  nowMs = function(){ return base + off; };
  try {
    setDay(false, 'main', 'solo');
    eq('T27-30 見出しは おかえりタイムアタック', txt('hdTitle1'), 'おかえりタイムアタック');
    eq('T27-31 はかり始める', state.today.taStart, base);
    off = 61000; updateTimers();
    ok('T27-32 のこり時間が出る（08:59）', txt('taTimer').indexOf('のこり 08:59') >= 0, txt('taTimer'));
    ok('T27-33 ごほうびの知らせ', txt('taTimer').indexOf('10ぷんで クリアすると どうが ＋1ぷん') >= 0, txt('taTimer'));
    off = 9 * 60000 + 59000;
    ANSWER = true;
    tapAllSora('main', 'mainCards');
    ok('T27-34 9ふん59びょうで クリア＝ボーナス', state.today.taBonus === true, state.today.taMs);
    eq('T27-35 お祝いの見出し', txt('celebTitle'), 'タイムアタック クリア！');
    ok('T27-36 お祝いに ＋1ぷん', txt('celebLines').indexOf('じかんないに クリア！ どうが ＋1ぷん') >= 0, txt('celebLines'));
    eq('T27-37 どうがタイムは31ぷん', rewardMinToday(), 31);
    /* じかんを すぎた日 */
    off = 0;
    setDay(false, 'main', 'solo');
    off = 10 * 60000 + 1000; updateTimers();
    ok('T27-38 すぎたら のこりを出さず やりきろう', txt('taTimer').indexOf('のこり') < 0 && txt('taTimer').indexOf('さいごまで やりきろう') >= 0, txt('taTimer'));
    tapAllSora('main', 'mainCards');
    ok('T27-39 10ぷんを すぎたら ボーナスなし', state.today.taBonus === false, state.today.taMs);
    ok('T27-40 お祝いは やりきったね（＋は出ない）', txt('celebLines').indexOf('さいごまで やりきったね') >= 0 && txt('celebLines').indexOf('＋') < 0, txt('celebLines'));
    eq('T27-41 どうがタイムは30ぷんのまま', rewardMinToday(), 30);
    /* 休日は はからない */
    off = 0;
    setDay(true, 'main', 'solo');
    ok('T27-42 休日は はからない', !state.today.taStart && txt('taTimer') === '', txt('taTimer'));
    eq('T27-43 休日の見出しは きょうの クエスト', txt('hdTitle1'), 'きょうの クエスト');
  } finally { nowMs = _nm; }
});
step('T27d はやい・おそい', function(){
  var cases = [[18 * 60 + 59, 31, '7じまえ＝＋1'], [19 * 60, 30, '7じちょうど＝ふえない'], [20 * 60, 30, '8じちょうど＝へらない'],
               [20 * 60 + 7, 23, '8じ7ふん＝－7'], [20 * 60 + 20, 10, '8じ20ぷん＝10'], [22 * 60, 10, '10じ＝10ぷんは のこる']], i;
  for (i = 0; i < cases.length; i++) {
    FAKE_MIN = cases[i][0];
    setDay(false, 'main2', 'solo');
    ANSWER = false;   /* おふろ（せんとうではない）・ワークは あとで・ごはんは たちあるいた になるので 下で もどす */
    tapAllSora('main2', 'main2Cards');
    state.today.walked = false;
    eq('T27-5' + i + ' ' + cases[i][2], rewardMinToday(), cases[i][1]);
  }
  /* はなまるの うちわけ */
  FAKE_MIN = 18 * 60 + 30;
  setDay(false, 'main2', 'solo');
  ANSWER = true;
  tapAllSora('main2', 'main2Cards');
  ok('T27-56 はなまるに 7じまでに おわった ＋1ぷん', txt('celebLines').indexOf('7じまでに おわった ＋1ぷん') >= 0, txt('celebLines'));
  /* たちあるいて 25、8じを 20ぷん すぎ → 10 */
  FAKE_MIN = 20 * 60 + 20;
  setDay(false, 'main2', 'solo');
  ANSWER = false;
  tapAllSora('main2', 'main2Cards');
  eq('T27-57 たちあるいた25から 20ぷん すぎ＝10ぷん', rewardMinToday(), 10);
  ok('T27-58 ひかれた分は15', txt('celebLines').indexOf('8じを すぎた －15ふん') >= 0, txt('celebLines'));
  /* 休日は 時刻の ルールが はたらかない */
  FAKE_MIN = 21 * 60;
  setDay(true, 'main', 'solo');
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T27-59 休日は 21:00に おえても へらない（せんとう35）', rewardMinToday(), 35);
  FAKE_MIN = 17 * 60;
});
step('T27e カウントダウン', function(){
  var _ns = nowSec, sec = 18 * 3600 + 30 * 60 + 5;
  nowSec = function(){ return sec; };
  try {
    setDay(false, 'main2', 'solo');
    ok('T27-60 8じまでの のこり', txt('q2Timer').indexOf('8じまで あと 1:29:55') >= 0, txt('q2Timer'));
    ok('T27-61 7じまでの知らせ', txt('q2Timer').indexOf('7じまでに おわると どうが ＋1ぷん') >= 0, txt('q2Timer'));
    sec = 19 * 3600 + 30 * 60; updateTimers();
    ok('T27-62 7じを すぎたら 知らせが かわる', txt('q2Timer').indexOf('あと 30:00') >= 0 && txt('q2Timer').indexOf('8じを すぎると どうがが へるよ') >= 0, txt('q2Timer'));
    sec = 20 * 3600 + 7 * 60 + 30; updateTimers();
    ok('T27-63 8じを すぎたら へった分と 10ぷんの知らせ', txt('q2Timer').indexOf('8じを すぎたよ') >= 0 && txt('q2Timer').indexOf('－7ふん') >= 0 && txt('q2Timer').indexOf('10ぷんは みられるよ') >= 0, txt('q2Timer'));
    ok('T27-64 すぎたときは 形も かわる（色だけに頼らない＝ことばが かわる）', $('q2Timer').className.indexOf('over') >= 0);
    state.today.machiko = true; render();
    ok('T27-65 まちこ先生の日も カウントダウンは出る', txt('q2Timer').indexOf('8じ') >= 0, txt('q2Timer'));
  } finally { nowSec = _ns; }
});
step('T27f パパに かつと ＋1ぷん', function(){
  FAKE_MIN = 19 * 60 + 30;   /* はやい・おそいが かからない時刻 */
  setDay(false, 'main', 'ask');
  ok('T27-70 聞く画面に かつと どうが ＋1ぷん', txt('vsAskNote') === 'かつと どうが ＋1ぷん', txt('vsAskNote'));
  click($('btnVsYes'));
  state.today.taSkip = true; state.today.taStart = null;   /* タイムアタックの分を まぜない */
  ANSWER = true;
  tapAllSora('main', 'mainCards');
  eq('T27-71 クエスト①で かった', winnerOf('main'), 'sora');
  ok('T27-72 お祝いに パパに かった ＋1ぷん', txt('celebLines').indexOf('パパに かった！ どうが ＋1ぷん') >= 0, txt('celebLines'));
  click($('btnVsNo'));
  ANSWER = false;
  tapAllSora('main2', 'main2Cards');
  state.today.walked = false;
  eq('T27-73 かったのは1つ＝31ぷん', rewardMinToday(), 31);
  /* パパが かった日は ふえない */
  setDay(false, 'main');
  state.today.taSkip = true; state.today.taStart = null;
  tapAllPapa('main', 'mainCards');
  tapAllSora('main', 'mainCards');
  eq('T27-74 パパが かった日は ふえない', rewardBaseToday(), 30);
  /* きょうそうを えらばなかった日も ふえない */
  setDay(false, 'main', 'solo');
  state.today.taSkip = true; state.today.taStart = null;
  tapAllSora('main', 'mainCards');
  eq('T27-75 えらばなかった日は ふえない', rewardBaseToday(), 30);
  /* 朝の かちは ふえない */
  setDay(false, 'morning');
  state.today.win = { morning: 'sora' };
  eq('T27-76 朝の かちは どうがに ふえない', rewardBaseToday(), 30);
  /* おやすみクエスト */
  setDay(false, 'after', 'ask');
  ok('T27-77 おやすみクエストの知らせ', txt('vsAskNote') === 'かつと ねるまえの どうが ＋1ぷん', txt('vsAskNote'));
  click($('btnVsYes'));
  ANSWER = true;
  tapAllSora('after', 'afterCards');
  eq('T27-78 ねるまえタイムは6ぷん', petitMinToday(), 6);
  ok('T27-79 お祝いに 6ぷん', txt('celebLines').indexOf('ピタゴラタイム 6ぷん！') >= 0, txt('celebLines'));
  setDay(false, 'after', 'solo');
  tapAllSora('after', 'afterCards');
  ok('T27-80 そらだけの日は 5ふん', petitMinToday() === 5 && txt('celebLines').indexOf('ピタゴラタイム 5ふん！') >= 0, txt('celebLines'));
  click($('btnCeleb'));
  eq('T27-81 ねるまえタイムの長さ', videoConf().minutes, 5);
  setDay(false, 'morning', 'ask');
  eq('T27-82 朝の聞く画面には 知らせを出さない', txt('vsAskNote'), '');
  FAKE_MIN = 17 * 60;
});
step('T27g 画面いっぱい', function(){
  var ids = ['fitWelcome', 'fitVs', 'fitMorningEnd', 'fitNight', 'fitCeleb'], i, el, r;
  var vw = window.innerWidth, vh = window.innerHeight;
  function chk(name, id){
    el = $(id); r = el.getBoundingClientRect();
    ok('T27-9 ' + name + ' 大きさを そろえた', (el.style.transform || el.style.webkitTransform || '').indexOf('scale(') === 0, el.style.transform);
    ok('T27-9 ' + name + ' 画面から はみ出さない', r.right <= vw + 1 && r.bottom <= vh + 1 && r.left >= -1 && r.top >= -1,
       Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom) + ' / ' + vw + 'x' + vh);
    ok('T27-9 ' + name + ' はばか高さの どちらかが 画面の8わり以上', r.width >= vw * 0.8 || (r.bottom - r.top) >= (vh - r.top) * 0.8 || (el.style.transform || '').indexOf('scale(2.6') === 0,
       Math.round(r.width) + 'x' + Math.round(r.height));
  }
  setDay(false, 'welcome'); chk('おかえりなさい', 'fitWelcome');
  setDay(false, 'main', 'ask'); chk('パパと きょうそう する？', 'fitVs');
  setDay(false, 'morningEnd'); morningDrawn = ''; render(); chk('いってらっしゃい', 'fitMorningEnd');
  setDay(false, 'night'); nightDrawn = ''; render(); chk('おやすみ', 'fitNight');
  /* 行が いちばん多い はなまる（せんとう・たちあるき・タイムアタック・パパ・ワークあとで・8じすぎ） */
  setDay(false, 'celeb1');
  state.today.sento = true; state.today.walked = true; state.today.taBonus = true; state.today.workLater = true;
  state.today.win = { main: 'sora', main2: 'sora' }; state.today.finishMin = 20 * 60 + 5;
  render(); chk('はなまる（行が多い）', 'fitCeleb');
  ok('T27-95 はなまるの行は9つ', $('celebLines').childNodes.length === 9, $('celebLines').childNodes.length);
  hideOverlays();
});
step('T27h おとなのひと の がめんを みる', function(){
  var before, raw0, i, key, bad = [], n;
  setDay(false, 'main2', 'solo');
  state.today.doneMain2 = [true]; save();
  before = JSON.stringify(state);
  raw0 = window.localStorage.getItem(LS_KEY);
  openSettings();
  n = $('pvList').childNodes.length;
  ok('T27-100 プレビューのボタンが 画面の数だけ出る', n === PV_LIST.length && n >= 20, n);
  ok('T27-101 いまの設定に しょっきを かたづける', txt('confInfo').indexOf('しょっきを かたづける') >= 0);
  ok('T27-102 いまの設定に 新しいチャンネル', txt('confInfo').indexOf('ひよりの むしにっき') >= 0 && txt('confInfo').indexOf('さかなクン') >= 0);
  ok('T27-103 いまの設定に 時間のルール', txt('confInfo').indexOf('10分以内にクリア ＋1分') >= 0 && txt('confInfo').indexOf('最低 10分は見られる') >= 0, txt('confInfo').slice(0, 300));
  click($('pvList').childNodes[0]);
  ok('T27-104 押すと プレビューが始まる', pvSnap !== null && $('pvBar').style.display === 'block');
  ok('T27-105 設定は とじる', $('ovSettings').className === 'ov');
  for (i = 0; i < PV_LIST.length; i++) {
    key = PV_LIST[i][0];
    try { pvStart(key); } catch (e) { bad.push(key + ':' + e); }
    if (window.localStorage.getItem(LS_KEY) !== raw0) bad.push(key + ':端末の記録が変わった');
  }
  eq('T27-106 どの画面も 例外なく開き、端末の記録は変わらない', bad.join('|'), '');
  pvStart('celeb1');
  ok('T27-107 はなまるの見本が出る', state.today.phase === 'celeb1' && $('ovCeleb').className.indexOf('on') >= 0 && txt('celebTitle') === 'はなまる！');
  pvStart('taClear');
  eq('T27-108 タイムアタック クリアの見本', txt('celebTitle'), 'タイムアタック クリア！');
  pvStart('main2');
  tapAllSora('main2', 'main2Cards');   /* プレビューの中で進めても */
  click($('pvBar'));
  ok('T27-109 おわると もとの記録に もどる', JSON.stringify(state) === before, state.today.phase);
  ok('T27-110 端末の記録も そのまま', window.localStorage.getItem(LS_KEY) === raw0);
  ok('T27-111 おわるボタンは きえ、設定へ もどる', $('pvBar').style.display === 'none' && $('ovSettings').className.indexOf('on') >= 0 && pvSnap === null);
  /* おわったあとは ふつうに保存できる */
  state.today.sento = true; save();
  ok('T27-112 おわったあとは 保存できる', window.localStorage.getItem(LS_KEY) !== raw0);
  /* プレビュー中の長押し＝おわらせる */
  pvStart('night');
  holdStart();
  ok('T27-113 プレビュー中の長押しは プレビューを おわらせる', pvSnap === null && $('pvBar').style.display === 'none');
  hideOverlays();
});

/* T28 v46（2026-12-18 しげ指示＝ChatGPTの候補を査読し、長さで仕分けて登録）
   足した6つは、毎朝の便が動画を取ってくるまで一覧が空＝えらぶ画面に出ない。
   そこで、試験の中だけ 全部のチャンネルに仮の動画を1本入れて、
   「全部が出そろった日」の えらぶ画面が 1画面に収まるかを測る。おわったら一覧を元へ戻す。 */
step('T28 v46 チャンネルの追加', function(){
  var want = { main: [['PLOEDIkStOhJdckobZ0TVG2S7BYJugGn1j', 'ものが できるまで'], ['PLglYF2p7sIC0SR2ztt7WiLGvokomjMk7z', 'どうぶつ きそうてんがい'],
                      ['UUQ0_JQL4wdQd-Xe5hC4PwTg', 'マディの かがく（えいご）'], ['PLgeXOVaJo_gl1ZIpbYyPRXzQner7-5j5k', 'リスの アスレチック']],
               petit: [['UUe6DM7O_OrLrg7ZmkfDJz8w', 'まきたしゅうの こんちゅう'], ['UUoTvBZck8BZ_i3CAVDRXa3Q', 'おしごとの とびら']] };
  var keys = ['main', 'petit'], k, i, j, f, src, seen;
  for (k = 0; k < keys.length; k++) {
    src = VIDEO_SOURCES[keys[k]];
    for (i = 0; i < want[keys[k]].length; i++) {
      f = '';
      for (j = 0; j < src.length; j++) { if (src[j].id === want[keys[k]][i][0]) f = src[j].name; }
      eq('T28-1 ' + keys[k] + ' に ' + want[keys[k]][i][1], f, want[keys[k]][i][1]);
    }
    seen = {};
    for (j = 0; j < src.length; j++) {
      ok('T28-2 ' + keys[k] + ' の番号は UU か PL で始まる（' + src[j].name + '）', /^(UU|PL)[\w-]+$/.test(src[j].id), src[j].id);
      ok('T28-3 ' + keys[k] + ' に同じ番号が2つ無い（' + src[j].name + '）', !seen[src[j].id], src[j].id);
      seen[src[j].id] = 1;
    }
  }
  eq('T28-4 どうがタイムは11', VIDEO_SOURCES.main.length, 11);
  eq('T28-5 ねるまえタイムは4', VIDEO_SOURCES.petit.length, 4);

  /* 全部が出そろった日の えらぶ画面 */
  var keep = JSON.stringify(VIDEO_LISTS), kinds = [[1, 'main', 'video1', 'three', 11], [2, 'petit', 'video2', 'two', 4]];
  var a, lst, has, box, kids, r, vw = window.innerWidth, vh = window.innerHeight, worst, h0, lines, nr;
  for (a = 0; a < kinds.length; a++) {
    lst = VIDEO_LISTS[kinds[a][1]];
    if (!lst) { lst = VIDEO_LISTS[kinds[a][1]] = { sources: [] }; }
    src = VIDEO_SOURCES[kinds[a][1]];
    for (i = 0; i < src.length; i++) {
      has = false;
      for (j = 0; j < lst.sources.length; j++) { if (lst.sources[j].id === src[i].id && (lst.sources[j].items || []).length) has = true; }
      if (!has) lst.sources.push({ id: src[i].id, name: src[i].name, items: [{ id: 'aaaaaaaaaaa', t: 'かりの どうが' }] });
    }
    setDay(false, kinds[a][2]);
    state.today.endAt = null;
    setChosenSrc(kinds[a][0], -1);
    render();
    box = $('vidPickBtns'); kids = box.childNodes;
    eq('T28-6 ' + kinds[a][1] + ' 出そろうと札は ' + kinds[a][4], kids.length, kinds[a][4]);
    eq('T28-7 ' + kinds[a][1] + ' 列の形', box.className, kinds[a][3]);
    worst = ''; h0 = kids.length ? kids[0].getBoundingClientRect().height : 0; lines = 0;
    for (i = 0; i < kids.length; i++) {
      r = kids[i].getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) worst = kids[i].textContent + ' ' + Math.round(r.right) + ',' + Math.round(r.bottom);
      if (Math.abs(r.height - h0) > 1) lines++;
    }
    ok('T28-8 ' + kinds[a][1] + ' 札が ぜんぶ 画面の中（' + vw + 'x' + vh + '）', worst === '', worst);
    ok('T28-9 ' + kinds[a][1] + ' 名前は ぜんぶ 1行（札の高さが そろう）', lines === 0, lines + ' / 高さ ' + Math.round(h0));
    nr = $('vidPickNote').getBoundingClientRect();
    ok('T28-10 ' + kinds[a][1] + ' 下の ひとこと も 画面の中', nr.bottom <= vh + 1, Math.round(nr.bottom) + ' / ' + vh);
  }
  VIDEO_LISTS = JSON.parse(keep);
  setChosenSrc(1, -1); setChosenSrc(2, -1);
  render();
});

/* ============================================================
   T29 スタンプが たまる（v49・しげ指摘「星のスタンプが たまらない」）
   v48までは スタンプと虫を「ねるまえタイムの どうがが おわって スタンプの画面に 入ったとき」に
   渡していた。どうがの とちゅうで ねて、つぎに 開いたのが よくあさ だと、その日の 分は 消えていた。
   v49＝おやすみクエストを おえた ときに 渡す（画面の はなやかさは スタンプの画面で 出す）。
   ============================================================ */
step('T29', function(){
  var keepDay = todayStr, z0, b;
  FAKE_MIN = 19 * 60 + 30;
  setDay(false, 'after');
  z0 = state.zukan.length;
  ANSWER = true;
  tapAllSora('after', 'afterCards');
  eq('T29-1 おやすみクエストを おえたら celeb2', state.today.phase, 'celeb2');
  eq('T29-2 おえた ときに スタンプが 1つ 増える', state.stamps, 1);
  ok('T29-3 おえた ときに 虫も 決まる', !!state.today.newBug && state.zukan.length === z0 + 1, state.today.newBug + '・' + state.zukan.length);
  /* ねるまえタイムを はじめて、とちゅうで ねる → よくあさ 開く */
  state.today.phase = 'video2';
  state.today.endAt = Date.now() + 10 * 60000;
  save();
  todayStr = function(){ return '2026-09-17'; };
  state = null; load(); ensureToday();
  eq('T29-4 よくあさ 開いても スタンプは のこる', state.stamps, 1);
  eq('T29-5 よくあさ 開いても 虫は のこる', state.zukan.length, z0 + 1);
  todayStr = keepDay;
  /* 同じ日に どうがを 見おわった ふつうの 流れ＝スタンプの画面で はなやかに 1回だけ */
  setDay(false, 'after');
  tapAllSora('after', 'afterCards');
  state.today.phase = 'stamp';
  render();
  eq('T29-6 スタンプの画面でも 2つめは 増えない', state.stamps, 1);
  b = $('stampCard');
  ok('T29-7 スタンプの画面で きょうの 1つが ぽんと 出る', !!(b && b.childNodes[0] && b.childNodes[0].className.indexOf('pop') >= 0), b && b.childNodes[0] ? b.childNodes[0].className : '(なし)');
  render();
  ok('T29-8 開きなおしたら ぽんは もう 出ない', b.childNodes[0].className.indexOf('pop') < 0, b.childNodes[0].className);
  /* 版が とちゅうで 上がった日（v48で おやすみクエストを おえて ねるまえタイムの 途中） */
  setDay(false, 'video2');
  state.lastStampDate = '';
  state.today.doneAfter = allTrue(afterTaskList().length);
  state.today.stampFresh = undefined;
  ensureToday();
  eq('T29-9 版が 上がった日も ねるまえタイムなら スタンプを 渡す', state.stamps, 1);
  /* きょうを やりなおす＝きょうの 分を 1つ もどす（これまでと おなじ） */
  setDay(false, 'after');
  tapAllSora('after', 'afterCards');
  window.confirm = function(){ return true; };
  $('btnResetToday').click();
  eq('T29-10 きょうを やりなおすと スタンプが もどる', state.stamps, 0);
  /* おとなの「がめんを みる」は 記録を かえない */
  setDay(false, 'after');
  state.stamps = 3; save();
  pvStart('celeb2'); pvStart('stamp'); pvEnd();
  eq('T29-11 がめんを みるだけでは スタンプは かわらない', state.stamps, 3);
  $('ovSettings').className = 'ov';
  FAKE_MIN = 17 * 60;
});

/* ============================================================
   T30 おとなの画面で スタンプの数を 1こずつ 直す（v50・しげ依頼）
   ============================================================ */
step('T30', function(){
  setDay(false, 'after');
  state.stamps = 3; state.lastStampDate = 'X'; save();
  openSettings();
  ok('T30-1 ふやす・へらすの ボタンが ある', !!$('btnStampPlus') && !!$('btnStampMinus'), '');
  $('btnStampPlus').click();
  eq('T30-2 ふやすで 1こ 増える', state.stamps, 4);
  ok('T30-3 画面の 数も 直る', $('stampInfo').textContent.indexOf('いま 4個') === 0, $('stampInfo').textContent);
  $('btnStampMinus').click(); $('btnStampMinus').click();
  eq('T30-4 へらすで 1こずつ 減る', state.stamps, 2);
  eq('T30-5 きょうの 印は 触らない', state.lastStampDate, 'X');
  var raw = JSON.parse(localStorage.getItem('okaeriQuest_v1'));
  eq('T30-6 端末の 記録にも 残る', raw.stamps, 2);
  state.stamps = 0; save();
  $('btnStampMinus').click();
  eq('T30-7 0こより 下には ならない', state.stamps, 0);
  state.stamps = state.settings.stampGoal; save();
  $('btnStampPlus').click();
  eq('T30-8 目標の 数より 上には ならない', state.stamps, state.settings.stampGoal);
  state.stamps = 0; state.lastStampDate = ''; save();
  $('ovSettings').className = 'ov';
});

/* ---- 結果 ---- */
window.setTimeout = _setTimeout;
(function(){
  var pre = document.createElement('pre'), fails = [], i;
  for (i = 0; i < T.log.length; i++) { if (T.log[i].indexOf('PASS') !== 0) fails.push(T.log[i]); }
  pre.id = 'tresult';
  pre.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:99999;background:#fff;color:#000;font-size:13px;overflow:auto;padding:12px;margin:0;white-space:pre-wrap';
  pre.textContent = 'RESULT total=' + (T.pass + T.fail) + ' PASS=' + T.pass + ' FAIL=' + T.fail +
    '\n\n' + (fails.length ? fails.join('\n') : '(FAILなし)') + '\n\n---- 全件 ----\n' + T.log.join('\n');
  document.body.appendChild(pre);
  document.title = 'total=' + (T.pass + T.fail) + ' PASS=' + T.pass + ' FAIL=' + T.fail;
  window.__T = T;
})();
