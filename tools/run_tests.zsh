# おかえりクエスト ── 試験（tools/tests_app.js）を 無音の複製で 3つの 画面の大きさで 回す（CCが使う）。
#   使い方＝ zsh tools/run_tests.zsh        終了コード 0=全部 FAIL 0 / 1=どれか FAIL
ROOT="${0:A:h:h}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
HEADLESS="/Users/shigemurasatoshi/dev/AI_Operating_Vault/50_tools/headless_run.zsh"
mkdir -p "$ROOT/logs"
/usr/bin/python3 "$ROOT/tools/mkpage.py" --selftest || exit 1
/usr/bin/python3 "$ROOT/tools/mkpage.py" --out "$ROOT/_test.html" --inject "$ROOT/tools/tests_app.js" > /dev/null || exit 1
BAD=0
for sz in 1024,783 1024,891 768,1167; do   # 画面なしの Chrome は 窓の たてから 143px が 引かれる＝中身は 1024×640・1024×748・768×1024
  OUT="$ROOT/logs/test_${sz/,/x}.txt"
  zsh /Users/shigemurasatoshi/dev/AI_Operating_Vault/50_tools/headless_run.zsh 240 "$CHROME" --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --virtual-time-budget=30000 --window-size=$sz --hide-scrollbars \
    --dump-dom "file://$ROOT/_test.html" 2>/dev/null | sed -n '/<pre id="tresult"/,/---- 全件 ----/p' | sed -e 's/<pre id="tresult"[^>]*>//' > "$OUT"
  HEAD=$(head -1 "$OUT")
  print "$sz  $HEAD"
  print -r -- "$HEAD" | grep -q 'FAIL=0$' || { BAD=1; sed -n '3,40p' "$OUT"; }
  grep -c "PASS T11" "$OUT" > /dev/null
done
exit $BAD
