/* ずかんの つながり（zlink.js・古い Safari で動く書き方だけ）
   6本の アプリ（おかえり・きいて まる・ほしの もんだい・ちえ・くるくる・わけを）の ずかんを 1つに あつめる 共通の 部品。
   正本＝~/dev/zukan-hub/client/zlink.js（各アプリの src へ そのまま 写す。直すときは 正本を 直して 写し直す）
   設計＝AI_Operating_Vault 30_generated/reports/okaeri_shared_zukan_design_20261202.html（案A）
   ・送るのは 自分で 見つけた 虫の 記号と アプリ名だけ（子の 呼び名・練習の 記録・正誤は 送らない）
   ・受け取った 虫は「控え」として 分けて 持ち、送り返さない。控えは 増えるだけ（あつめばの やり直し＝gen が 変わった ときだけ 入れかえる）
   ・つなぐのは 息子の iPad（iOS 10.3）だけ。ほかの 端末は 大人の 画面で「つなぐ」を 入れた ときだけ（パソコンの 検査は 送らない）
   ・通信が 無くても、失敗しても、あそびと 記録は 止まらない（全部 try で 囲む・おそい 返事は 捨てる）
   ・端末の 記録は この部品では 読み書きしない＝控えの 保存は アプリが 渡す save で 行う（K29 記録の 名前は アプリの もの） */
(function (global) {
  'use strict';
  var Z = global.ZL = {};
  Z.VERSION = 2;
  Z.URL = 'https://script.google.com/macros/s/AKfycbyUavPjfGbsZUjDVUs_3mlpGaVlXn9FOWO_3sJg2-ZfXu6bgM7JLF3AWRI7DlnXlDXjrw/exec';
  Z.NS = 'main';
  Z.TIMEOUT = 20000;
  Z.APPS = ['okaeri', 'kiite', 'hoshi', 'chie', 'kurukuru', 'wake'];
  /* 許可表＝あつめば（Code.js の ALLOW_IDS）と 同じ。前の 44 は 甲虫44種（きいて まる の KM.ZUKAN と 同じ 並び） */
  Z.MAIN = ['herakuresu_ookabuto', 'kookasasu_ookabuto', 'atorasu_ookabuto', 'neputyuun_ookabuto', 'satan_ookabuto',
    'guranto_shirokabuto', 'gohonzuno_kabuto', 'akuteon_zoukabuto', 'kentaurusu_ookabuto', 'sai_kabuto',
    'nokogiri_kuwagata', 'ookuwagata', 'miyama_kuwagata', 'kokuwagata', 'hirata_kuwagata',
    'akaashi_kuwagata', 'suji_kuwagata', 'girafa_nokogiri', 'nijiiro_kuwagata', 'tarandusu_ootsuya',
    'parawan_oohirata', 'sumatora_oohirata', 'ougon_oni_kuwagata', 'erafusu_hosoaka', 'mengata_kuwagata',
    'mandiburarisu_futamata', 'antaeusu_ookuwagata', 'yooroppa_miyama', 'rakodaaru_tsuya', 'goraiasu_ootsunohanamuguri',
    'tenaga_kogane', 'kanabun', 'yamato_tamamushi', 'gengorou', 'genji_botaru',
    'gomadara_kamikiri', 'ruriboshi_kamikiri', 'oo_osamushi', 'hanmyou', 'midori_senchikogane',
    'daikoku_kogane', 'sukarabe', 'oozoumushi', 'mizusumashi'];
  /* そのほか＝44種に いない 生き物（同じ 生き物は 1つ） */
  Z.OTHER = ['kabutomushi', 'erefasu_zoukabuto', 'sakana', 'katatsumuri', 'tentoumushi', 'kotori', 'imomushi', 'kaeru', 'chou', 'zou'];
  Z.ALLOW = Z.MAIN.concat(Z.OTHER);
  /* なまえ（子の 画面に 出す＝ひらがな・カタカナだけ）。並びは Z.ALLOW と 同じ */
  Z.NAMES = ['ヘラクレスオオカブト', 'コーカサスオオカブト', 'アトラスオオカブト', 'ネプチューンオオカブト', 'サタンオオカブト',
    'グラントシロカブト', 'ゴホンヅノカブト', 'アクティオンゾウカブト', 'ケンタウルスオオカブト', 'サイカブト',
    'ノコギリクワガタ', 'オオクワガタ', 'ミヤマクワガタ', 'コクワガタ', 'ヒラタクワガタ',
    'アカアシクワガタ', 'スジクワガタ', 'ギラファノコギリクワガタ', 'ニジイロクワガタ', 'タランドゥスオオツヤクワガタ',
    'パラワンオオヒラタクワガタ', 'スマトラオオヒラタクワガタ', 'オウゴンオニクワガタ', 'エラフスホソアカクワガタ', 'メンガタクワガタ',
    'マンディブラリスフタマタクワガタ', 'アンタエウスオオクワガタ', 'ヨーロッパミヤマクワガタ', 'ラコダールツヤクワガタ', 'ゴライアスオオツノハナムグリ',
    'テナガコガネ', 'カナブン', 'ヤマトタマムシ', 'ゲンゴロウ', 'ゲンジボタル',
    'ゴマダラカミキリ', 'ルリボシカミキリ', 'オオオサムシ', 'ハンミョウ', 'ミドリセンチコガネ',
    'ダイコクコガネ', 'スカラベ', 'オオゾウムシ', 'ミズスマシ',
    'かぶとむし', 'エレファスゾウカブト', 'さかな', 'かたつむり', 'てんとうむし', 'ことり', 'いもむし', 'かえる', 'ちょう', 'ぞう'];
  Z.nameOf = function (id) { var i = idx(Z.ALLOW, id); return i >= 0 ? Z.NAMES[i] : ''; };
  /* おかえりクエスト の 旧い 記号 → 共通の 記号（記録は 書きかえず、読むときに 当てる） */
  Z.OLD = { okaeri: { kabuto: 'kabutomushi', nokogiri: 'nokogiri_kuwagata', miyama: 'miyama_kuwagata', ookuwa: 'ookuwagata',
    kokuwa: 'kokuwagata', hirata: 'hirata_kuwagata', nijiiro: 'nijiiro_kuwagata', hercules: 'herakuresu_ookabuto',
    caucasus: 'kookasasu_ookabuto', atlas: 'atorasu_ookabuto', elephas: 'erefasu_zoukabuto', giraffa: 'girafa_nokogiri' } };
  Z.stat = 'まだ';          /* 大人の 画面に 出す 文 */
  Z.busy = false;
  Z.env = null;             /* 試験の ときだけ 作り物を 入れる { doc, win, setT, clearT, now } */
  var seq = 0;

  function env() {
    if (Z.env) { return Z.env; }
    return { doc: global.document, win: global, setT: function (f, ms) { return global.setTimeout(f, ms); },
      clearT: function (t) { global.clearTimeout(t); }, now: function () { return new Date().getTime(); } };
  }
  function idx(a, v) { var i; for (i = 0; i < a.length; i++) { if (a[i] === v) { return i; } } return -1; }
  function hhmm(ms) { var d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return h + ':' + (m < 10 ? '0' : '') + m; }

  /* つなぐ 端末か＝息子の iPad（iOS 10.3）か、大人の 画面で つなぐ を 入れた */
  Z.device = function (ua, on) {
    if (on === true) { return true; }
    ua = String(ua || '');
    return /iPad/.test(ua) && /OS 10\D3/.test(ua);   /* 10 と 3 の あいだは 下線（古い書き方の 検査が 数字の 区切りと まちがえない 形） */
  };
  /* 許可表に ある 記号だけ・重なりなし */
  Z.clean = function (ids) {
    var out = [], i, id;
    for (i = 0; ids && i < ids.length; i++) { id = ids[i]; if (typeof id === 'string' && idx(Z.ALLOW, id) >= 0 && idx(out, id) < 0) { out.push(id); } }
    return out;
  };
  /* 旧い 記号を 共通の 記号へ（当たらない ものは そのまま＝clean で 落ちる） */
  Z.mapOld = function (app, ids) {
    var t = Z.OLD[app] || {}, out = [], i;
    for (i = 0; ids && i < ids.length; i++) { out.push(t.hasOwnProperty(ids[i]) ? t[ids[i]] : ids[i]); }
    return out;
  };
  /* 控え（{ gen, ids:[] }）と あつめばの 返事を 合わせる。控えは 増えるだけ。gen が ちがう ときだけ 入れかえ */
  Z.merge = function (copy, res) {
    var out, k, i;
    if (!res || res.ok !== true || !res.ids || typeof res.ids !== 'object') { return copy || { gen: 0, ids: [] }; }
    out = { gen: typeof res.gen === 'number' ? res.gen : 0, ids: [] };
    if (copy && copy.gen === out.gen && copy.ids && copy.ids.length) { out.ids = Z.clean(copy.ids); }
    for (k in res.ids) { if (res.ids.hasOwnProperty(k) && idx(Z.ALLOW, k) >= 0 && idx(out.ids, k) < 0) { out.ids.push(k); } }
    return out;
  };
  Z.has = function (copy, id) { return !!(copy && copy.ids && idx(copy.ids, id) >= 0); };
  /* 自分の 分と 控えを あわせた 全体（ずかんの 画面・つぎに もらう 虫の 選び方に 使う） */
  Z.union = function (mine, copy) {
    var out = Z.clean(mine), i, c = (copy && copy.ids) || [];
    for (i = 0; i < c.length; i++) { if (idx(Z.ALLOW, c[i]) >= 0 && idx(out, c[i]) < 0) { out.push(c[i]); } }
    return out;
  };
  /* 全体で 持っているか（自分の 分は 旧い 記号も 当てる） */
  Z.got = function (app, mine, copy, id) { return idx(Z.union(Z.mapOld(app, mine || []), copy), id) >= 0; };
  /* 全体で まだの 虫（並びは Z.ALLOW）。0 なら 全部 そろった */
  Z.left = function (app, mine, copy) {
    var u = Z.union(Z.mapOld(app, mine || []), copy), out = [], i;
    for (i = 0; i < Z.ALLOW.length; i++) { if (idx(u, Z.ALLOW[i]) < 0) { out.push(Z.ALLOW[i]); } }
    return out;
  };
  /* つぎに もらう 虫＝アプリの 並び（order）を start から 見て、全体で まだの 最初の 1ぴき。
     アプリの 並びが 全部 そろっていたら、全体で まだの 虫（Z.ALLOW の 並び）から。全体で まだが 0 なら null（アプリの 今の 終わり方に もどす）
     返り値 { id, step }＝step は order の 中で 進んだ 数（order の 外から 選んだら -1） */
  Z.nextId = function (app, order, start, mine, copy) {
    var u = Z.union(Z.mapOld(app, mine || []), copy), n = (order && order.length) || 0, k, id, i;
    for (k = 0; k < n; k++) {
      id = Z.mapOld(app, [order[((start || 0) + k) % n]])[0];
      if (idx(Z.ALLOW, id) >= 0 && idx(u, id) < 0) { return { id: order[((start || 0) + k) % n], step: k }; }
    }
    for (i = 0; i < Z.ALLOW.length; i++) { if (idx(u, Z.ALLOW[i]) < 0) { return { id: Z.ALLOW[i], step: -1 }; } }
    return null;
  };

  /* script の 差し込みで 呼ぶ（古い Safari でも 確実）。cb(data, err) は 1回だけ。おそい 返事は 捨てる */
  Z.jsonp = function (query, cb) {
    var E = env(), name = 'zlcb' + (++seq) + '_' + E.now(), done = false, s, timer, head;
    function finish(data, err) {
      if (done) { return; }
      done = true;
      try { E.clearT(timer); } catch (e1) { /* なくても */ }
      E.win[name] = function () { /* おそい 返事は 捨てる（消すと 例外の 帯が 出る） */ };
      try { if (s && s.parentNode) { s.parentNode.removeChild(s); } } catch (e2) { /* なくても */ }
      try { cb(data, err); } catch (e3) { /* 呼んだ 側の 失敗で 止めない */ }
    }
    E.win[name] = function (data) { finish(data, null); };
    s = E.doc.createElement('script');
    s.onerror = function () { finish(null, 'つながらない'); };
    timer = E.setT(function () { finish(null, 'じかんぎれ'); }, Z.TIMEOUT);
    s.src = Z.URL + '?' + query + '&cb=' + name + '&t=' + E.now();
    head = E.doc.getElementsByTagName('head')[0] || E.doc.body;
    head.appendChild(s);
    return name;
  };

  /* 開いた とき・見つけた ときに 呼ぶ。自分で 見つけた 分を 全部 送り（届かなければ 次に 開いた とき また 送る）、全体を 受け取る
     opt = { app, mine:[記号], copy:{gen,ids}, on:真偽, ua:文字, save:function(新しい控え), done:function(文) }
     返り値＝送った（true）・つながない 端末（false） */
  Z.sync = function (opt) {
    var ids, q;
    try {
      if (!opt || idx(Z.APPS, opt.app) < 0) { Z.stat = 'アプリ名が ない'; return false; }
      if (!Z.device(opt.ua, opt.on)) { Z.stat = 'つながない たんまつ（大人の 画面の「この端末も」で つなぐ）'; return false; }
      if (Z.busy) { return true; }
      Z.busy = true;
      Z.stat = 'つないでいる';
      ids = Z.clean(Z.mapOld(opt.app, opt.mine || []));
      q = 'ns=' + Z.NS + '&op=' + (ids.length ? 'add' : 'get') + '&app=' + opt.app + (ids.length ? '&ids=' + ids.join(',') : '');
      Z.jsonp(q, function (res, err) {
        var c, n;
        Z.busy = false;
        if (res && res.ok === true) {
          c = Z.merge(opt.copy, res);
          try { if (opt.save) { opt.save(c); } } catch (e1) { /* 保存できなくても */ }
          n = Z.union(ids, c).length;
          Z.stat = 'とどいた ' + hhmm(env().now()) + '（ぜんぶの アプリで ' + n + ' ひき）';
        } else {
          Z.stat = 'とどかない ' + hhmm(env().now()) + '（' + (err || 'こたえが へん') + '）';
        }
        try { if (opt.done) { opt.done(Z.stat); } } catch (e2) { /* なくても */ }
      });
      return true;
    } catch (e) {
      Z.busy = false;
      Z.stat = 'とどかない（' + (e && e.message ? e.message : 'れいがい') + '）';
      return false;
    }
  };

  /* 自己点検（通信は しない＝作り物の doc と 時計で 動かす） */
  Z.selfTest = function () {
    var out = [], pass = 0, fail = 0, keep = Z.env, keepStat = Z.stat, keepBusy = Z.busy, made = [], timers = [], fwin = {}, t, c, r, saved, got, n;
    function ok(cond, label) { if (cond) { pass++; } else { fail++; out.push('FAIL ' + label); } }
    var fdoc = { createElement: function () { var s = { parentNode: null }; made.push(s); return s; },
      getElementsByTagName: function () { return [{ appendChild: function (s) { s.parentNode = { removeChild: function () { s.parentNode = null; } }; } }]; } };
    try {
      Z.env = { doc: fdoc, win: fwin, now: function () { return 1764670000000; },
        setT: function (f) { timers.push(f); return timers.length; }, clearT: function (i) { timers[i - 1] = null; } };
      ok(Z.ALLOW.length === 54 && Z.MAIN.length === 44 && Z.OTHER.length === 10, 'ZL 許可表は 54（44＋そのほか 10）');
      ok(!Z.device('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131', false), 'ZL パソコンは つながない（パソコンの 検査は 送らない）');
      ok(Z.device('Mozilla/5.0 (iPad; CPU OS 10_3_3 like Mac OS X) AppleWebKit/603.3.8', false), 'ZL 息子の iPad（iOS 10.3）は つなぐ');
      ok(Z.device('Mozilla/5.0 (Macintosh)', true), 'ZL 大人が つなぐ を 入れた 端末は つなぐ');
      ok(Z.clean(['sakana', 'zz_bad', 'sakana', 3, 'herakuresu_ookabuto']).join(',') === 'sakana,herakuresu_ookabuto', 'ZL 許可表に 無い 記号と 重なりは 送らない');
      r = Z.clean(Z.mapOld('okaeri', ['kabuto', 'nokogiri', 'miyama', 'ookuwa', 'kokuwa', 'hirata', 'nijiiro', 'hercules', 'caucasus', 'atlas', 'elephas', 'giraffa']));
      n = 0; for (t = 0; t < r.length; t++) { if (idx(Z.MAIN, r[t]) >= 0) { n++; } }
      ok(r.length === 12 && n === 10, 'ZL おかえりの 12ひき＝10ぴきは 44種・2ひきは そのほか（' + r.length + '・' + n + '）');
      c = Z.merge({ gen: 0, ids: ['sakana'] }, { ok: true, gen: 0, ids: { kanabun: ['chie', '2026-12-02'] } });
      ok(c.gen === 0 && c.ids.join(',') === 'sakana,kanabun', 'ZL 控えは 増えるだけ（取り上げない）');
      c = Z.merge({ gen: 0, ids: ['sakana'] }, { ok: true, gen: 1, ids: {} });
      ok(c.gen === 1 && c.ids.length === 0, 'ZL あつめばの やり直し（gen が 変わる）で 控えを 捨てる');
      c = Z.merge({ gen: 0, ids: ['sakana'] }, { ok: false, err: 'server' });
      ok(c.ids.join(',') === 'sakana', 'ZL へんな 返事では 控えを 変えない');
      c = Z.merge(null, { ok: true, gen: 0, ids: { zz_bad: ['kiite', 'x'], sakana: ['kiite', 'x'] } });
      ok(c.ids.join(',') === 'sakana', 'ZL 許可表に 無い 記号は 受け取らない');
      ok(Z.union(['sakana'], { gen: 0, ids: ['sakana', 'kanabun'] }).length === 2, 'ZL 全体＝自分の 分と 控えを あわせる');
      ok(Z.NAMES.length === 54 && Z.nameOf('zou') === 'ぞう' && Z.nameOf('herakuresu_ookabuto') === 'ヘラクレスオオカブト' && Z.nameOf('zz') === '', 'ZL なまえは 54（並びは 許可表と 同じ）');
      ok(Z.got('okaeri', ['kabuto'], null, 'kabutomushi') && Z.got('kiite', [], { gen: 0, ids: ['kanabun'] }, 'kanabun') && !Z.got('kiite', [], null, 'kanabun'), 'ZL 全体で 持っているか（旧い 記号も 当てる）');
      ok(Z.left('kiite', Z.MAIN, { gen: 0, ids: ['sakana'] }).length === 9, 'ZL 全体で まだの 虫');
      r = Z.nextId('kiite', ['a_x', 'kanabun', 'sakana'], 0, [], { gen: 0, ids: ['kanabun'] });
      ok(r && r.id === 'sakana' && r.step === 2, 'ZL つぎの 虫＝アプリの 並びで 全体で まだの 最初（' + (r && r.id) + '・' + (r && r.step) + '）');
      r = Z.nextId('okaeri', ['kabuto', 'nokogiri'], 1, ['nokogiri'], null);
      ok(r && r.id === 'kabuto' && r.step === 1, 'ZL つぎの 虫＝旧い 記号の 並びでも 選べる（' + (r && r.id) + '）');
      r = Z.nextId('kiite', ['sakana'], 0, ['sakana'], { gen: 0, ids: Z.MAIN });
      ok(r && r.id === 'kabutomushi' && r.step === -1, 'ZL アプリの 並びが そろったら 全体で まだの 虫から（' + (r && r.id) + '）');
      ok(Z.nextId('kiite', ['sakana'], 0, Z.ALLOW, null) === null, 'ZL 全体で まだが 0 なら null（アプリの 今の 終わり方へ）');
      /* つながない 端末は 何も 差し込まない */
      made = [];
      r = Z.sync({ app: 'kiite', mine: ['sakana'], copy: null, on: false, ua: 'Mozilla/5.0 (Macintosh) Chrome', save: function () {} });
      ok(r === false && made.length === 0, 'ZL つながない 端末では 何も 送らない');
      /* 送る 中身＝記号と アプリ名だけ */
      made = []; saved = null; got = null;
      r = Z.sync({ app: 'kiite', mine: ['herakuresu_ookabuto', 'zz_bad'], copy: { gen: 0, ids: [] }, on: true, ua: '',
        save: function (x) { saved = x; }, done: function (s) { got = s; } });
      ok(r === true && made.length === 1, 'ZL つなぐ 端末は 1つ 差し込む');
      t = made[0].src || '';
      ok(t.indexOf(Z.URL + '?ns=main&op=add&app=kiite&ids=herakuresu_ookabuto&cb=zlcb') === 0 && t.indexOf('zz_bad') < 0, 'ZL 送るのは 区画・アプリ名・記号だけ（' + t.slice(Z.URL.length) + '）');
      t = /cb=(zlcb[0-9_]+)/.exec(made[0].src)[1];
      fwin[t]({ ok: true, gen: 0, ids: { herakuresu_ookabuto: ['kiite', '2026-12-02'], sakana: ['chie', '2026-12-02'] } });
      ok(saved && saved.ids.join(',') === 'herakuresu_ookabuto,sakana' && got && got.indexOf('とどいた') === 0, 'ZL とどいた＝控えを 保存し 大人の 画面の 文を 出す（' + got + '）');
      ok(made[0].parentNode === null, 'ZL 返事の あと 差し込みを 片付ける');
      fwin[t]({ ok: true, gen: 0, ids: {} });
      ok(saved.ids.length === 2, 'ZL 2回目の 返事は 捨てる');
      /* じかんぎれ と おそい 返事 */
      made = []; got = null; timers = [];
      Z.sync({ app: 'kiite', mine: [], copy: null, on: true, ua: '', save: function () {}, done: function (s) { got = s; } });
      ok(made[0].src.indexOf('op=get') > 0 && made[0].src.indexOf('ids=') < 0, 'ZL 自分の 分が 0なら 受け取るだけ');
      t = /cb=(zlcb[0-9_]+)/.exec(made[0].src)[1];
      timers[0]();
      ok(got && got.indexOf('とどかない') === 0 && got.indexOf('じかんぎれ') > 0, 'ZL じかんぎれ＝とどかない の 文（' + got + '）');
      r = true; try { fwin[t]({ ok: true }); } catch (e4) { r = false; }
      ok(r, 'ZL おそい 返事でも 例外を 出さない');
      made = []; got = null;
      Z.sync({ app: 'kiite', mine: [], copy: null, on: true, ua: '', save: function () {}, done: function (s) { got = s; } });
      made[0].onerror();
      ok(got && got.indexOf('つながらない') > 0 && Z.busy === false, 'ZL つながらない＝とどかない の 文・次に また 送れる');
      ok(Z.sync({ app: 'zz', mine: [], on: true }) === false, 'ZL 許可表に 無い アプリ名では 送らない');
    } catch (e) {
      ok(false, 'ZL 自己点検で 例外 ' + (e && e.message ? e.message : e));
    }
    Z.env = keep; Z.stat = keepStat; Z.busy = keepBusy;
    return { pass: pass, fail: fail, lines: out };
  };
})(typeof window !== 'undefined' ? window : this);
