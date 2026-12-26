P=com.mestachat.mestatech
adb install -r -g $APK; adb shell pm verify-app-links --re-verify $P; sleep 25
S=$(adb shell pm get-app-links $P | tr -d '\r'); echo "$S" | sed 's/^/T /'
echo "$S" | grep -q "chat.mesta.in: verified" && echo "PASS 2 Android has verified chat.mesta.in for the signed app" || echo "FAIL 2 not verified"
open() { adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "$1" | tr -d '\r' | sed 's/^/T /'; sleep ${2:-6}; T=$(adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"); case "$T" in *$P/*) echo "PASS 2 $1 opens the app ($3)";; *) echo "FAIL 2 $1 opened $T ($3)";; esac; adb exec-out screencap -p > .github/shots/$4.png; }
mkdir -p .github/shots
adb shell am force-stop $P; open https://chat.mesta.in/app 9 "app closed" link_closed
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/app 4 "app in the background" link_warm
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/invite/TEST123 4 "invite link" link_invite
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/ 4 "home page" link_home
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in 4 "home page, no slash" link_bare
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/app/ 4 "with a slash" link_slash
# a tap in another app: the link in a text message
adb shell am start -a android.intent.action.SENDTO -d sms:5550100 --es sms_body https://chat.mesta.in/app >/dev/null; sleep 5; adb exec-out screencap -p > .github/shots/link_sms.png
# the video: a tapped result in Chrome that leads to the home page
mkdir -p /tmp/www; cat > /tmp/www/srv.py <<'P'
import http.server
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(s):
        if s.path.startswith('/r'):
            s.send_response(302); s.send_header('Location','https://chat.mesta.in/'); s.end_headers(); return
        to = '/r' if 'redirect' in s.path else 'https://chat.mesta.in/'
        b=('<meta name=viewport content="width=device-width"><a href="%s" style="position:fixed;inset:0;background:#cfe;font-size:40px">Mesta Chat result</a>'%to).encode()
        s.send_response(200); s.send_header('Content-Type','text/html'); s.end_headers(); s.wfile.write(b)
    def log_message(s,*a): pass
http.server.HTTPServer(('0.0.0.0',8000),H).serve_forever()
P
(python3 /tmp/www/srv.py >/dev/null 2>&1 &)
echo "T chrome $(adb shell pm list packages | grep -c com.android.chrome)"
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'; adb shell am set-debug-app --persistent com.android.chrome
S=$(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1); X=$(( ${S%x*} / 2 )); Y=$(( ${S#*x} / 2 ))
chrome() { adb shell am force-stop $P; adb shell am start -a android.intent.action.VIEW -d "$1" com.android.chrome >/dev/null; sleep ${4:-14}; adb exec-out screencap -p > .github/shots/$3_before.png; adb shell input tap $X $Y; sleep 9; adb exec-out screencap -p > .github/shots/$3_after.png; T=$(adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" | tr -d '\r'); echo "T $T"; }
want() { case "$T" in *$1*) echo "PASS 2 $2";; *) echo "FAIL 2 $2: $T";; esac; }
chrome http://10.0.2.2:8000/warmup x warm 25
chrome http://10.0.2.2:8000/ x chrome_link; want $P/ "home page result tapped in Chrome opens the app"
chrome http://10.0.2.2:8000/redirect x chrome_redirect; want $P/ "result that redirects to the home page opens the app"
adb shell am start -a android.intent.action.VIEW -d "https://www.google.com/search?q=mesta+chat" com.android.chrome >/dev/null; sleep 14; adb exec-out screencap -p > .github/shots/google.png
adb uninstall $P >/dev/null
chrome http://10.0.2.2:8000/ x chrome_noapp 8; want com.android.chrome "without the app the link stays in the browser"
for f in .github/shots/*.png; do echo "SHOT $(basename $f) $(convert $f -resize 300x -quality 55 jpg:- | base64 -w0)"; done
