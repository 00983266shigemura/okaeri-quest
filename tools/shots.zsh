# おかえりクエスト ── 画面の撮影（CCが目で確かめる用・無音の複製で）。使い方＝ zsh tools/shots.zsh [なまえ…]
#   なまえ＝tools/preview_hash.js の アドレスの末尾（morning / welcome / main / main2 / after / stamp / zukan / night / video1 / pv=celeb1 など）
#   撮った絵＝logs/shot_<なまえ>.png（logs は git に載せない）。明るい画面・1024×640。
ROOT="${0:A:h:h}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
HEADLESS="/Users/shigemurasatoshi/dev/AI_Operating_Vault/50_tools/headless_run.zsh"
[[ $# -ge 1 ]] || set -- welcome morning main main2 after stamp zukan night video1
mkdir -p "$ROOT/logs"
/usr/bin/python3 "$ROOT/tools/mkpage.py" --out "$ROOT/_preview.html" --inject "$ROOT/tools/preview_hash.js" > /dev/null || exit 1
for t in "$@"; do
  f="${t//=/_}"
  zsh "$HEADLESS" 60 "$CHROME" --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --virtual-time-budget=6000 --window-size=1024,640 --hide-scrollbars \
    --blink-settings=preferredColorScheme=1 --screenshot="$ROOT/logs/shot_$f.png" "file://$ROOT/_preview.html#$t" > /dev/null 2>&1
  [[ -s "$ROOT/logs/shot_$f.png" ]] && print "✓ $t → logs/shot_$f.png" || print "✕ $t"
done
