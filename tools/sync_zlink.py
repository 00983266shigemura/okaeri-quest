# -*- coding: utf-8 -*-
"""ずかんの つながり（共通の部品 zlink.js）を index.html へ入れる・同じかを確かめる。

なぜこの道具があるか（2026-12-09・ずかんの共通化 案A）:
  6本のアプリが同じ部品 zlink.js を使う。正本は ~/dev/zukan-hub/client/zlink.js。
  おかえりクエストは HTML 1枚で配る（組み立ての道具が無い）ので、
  src/zlink.js（正本の写し）を index.html の中の目印の間へ、そのまま入れる。
  手で直すと正本とずれる＝この道具だけが書く。

使い方:
  python3 tools/sync_zlink.py --write   src/zlink.js を index.html の目印の間へ入れる
  python3 tools/sync_zlink.py           確かめるだけ（①src/zlink.js が正本と md5 一致 ②index.html の中身が src/zlink.js と同じ）
  python3 tools/sync_zlink.py --selftest 負の対照つきの自己試験

終了コード: 0=PASS / 1=FAIL
"""
import hashlib
import io
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
INDEX = os.path.join(ROOT, 'index.html')
SRC = os.path.join(ROOT, 'src', 'zlink.js')
CANON = '/Users/shigemurasatoshi/dev/zukan-hub/client/zlink.js'
BEGIN = u'/* ZLINK-BEGIN（tools/sync_zlink.py が src/zlink.js をそのまま入れる。ここを手で直さない） */\n'
END = u'/* ZLINK-END */'


def md5(path):
    return hashlib.md5(open(path, 'rb').read()).hexdigest()


def block(text):
    """目印の間の中身を返す。目印がちょうど1組でなければ None。"""
    if text.count(BEGIN) != 1 or text.count(END) != 1:
        return None
    a = text.index(BEGIN) + len(BEGIN)
    b = text.index(END)
    if b < a:
        return None
    return text[a:b]


def check(index_text, src_text, src_md5, canon_md5):
    """問題の一覧を返す（空なら合格）。"""
    ng = []
    if canon_md5 is None:
        ng.append(u'正本が無い: ' + CANON)
    elif src_md5 != canon_md5:
        ng.append(u'src/zlink.js が正本と ちがう（%s・正本 %s）' % (src_md5, canon_md5))
    b = block(index_text)
    if b is None:
        ng.append(u'index.html に ZLINK の目印が ちょうど1組 ない')
    elif b != src_text:
        ng.append(u'index.html の中身が src/zlink.js と ちがう（--write で入れ直す）')
    return ng


def write():
    src = io.open(SRC, encoding='utf-8').read()
    text = io.open(INDEX, encoding='utf-8').read()
    if block(text) is None:
        print('NG: index.html に ZLINK の目印が ちょうど1組 ない（書きません）')
        return 1
    a = text.index(BEGIN) + len(BEGIN)
    b = text.index(END)
    new = text[:a] + src + text[b:]
    if new != text:
        io.open(INDEX, 'w', encoding='utf-8', newline='').write(new)
        print('OK: index.html へ src/zlink.js を入れた（%d字）' % len(src))
    else:
        print('OK: index.html は もう src/zlink.js と同じ（書き換えなし）')
    return 0


def selftest():
    text = io.open(INDEX, encoding='utf-8').read()
    src = io.open(SRC, encoding='utf-8').read()
    sm = md5(SRC)
    cm = md5(CANON) if os.path.exists(CANON) else None
    cases = [
        (u'正常系＝本物', text, src, sm, cm, True),
        (u'負の対照＝index.html の中身を1字変える', text.replace(u"Z.VERSION = 2;", u"Z.VERSION = 3;", 1), src, sm, cm, False),
        (u'負の対照＝src/zlink.js の md5 が正本と ちがう', text, src, 'x' * 32, cm, False),
        (u'負の対照＝目印が2組', text.replace(END, END + u'\n' + BEGIN + END, 1), src, sm, cm, False),
    ]
    ok = fail = 0
    for name, t, s, m1, m2, want in cases:
        if not want and t == text and m1 == sm:
            print(u'FAIL %s（差し替えが当たらない＝試験が空振り）' % name)
            fail += 1
            continue
        got = not check(t, s, m1, m2)
        if got == want:
            print(u'PASS ' + name)
            ok += 1
        else:
            print(u'FAIL ' + name)
            fail += 1
    print('selftest PASS=%d FAIL=%d' % (ok, fail))
    return 0 if fail == 0 else 1


def main():
    if '--write' in sys.argv:
        return write()
    if '--selftest' in sys.argv:
        return selftest()
    text = io.open(INDEX, encoding='utf-8').read()
    src = io.open(SRC, encoding='utf-8').read()
    sm = md5(SRC)
    cm = md5(CANON) if os.path.exists(CANON) else None
    ng = check(text, src, sm, cm)
    for p in ng:
        print(u'NG ' + p)
    if ng:
        print('sync_zlink FAIL（%d件）' % len(ng))
        return 1
    print('sync_zlink PASS（src/zlink.js は正本と同じ %s・index.html の中身も同じ）' % sm)
    return 0


if __name__ == '__main__':
    sys.exit(main())
