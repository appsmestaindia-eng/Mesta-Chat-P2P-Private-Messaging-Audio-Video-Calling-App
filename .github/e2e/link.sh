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
# taps the middle of the last element whose text or description contains $1
tapon() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > /tmp/u.xml; python3 - "$1" <<'P'
import re,sys,subprocess
x=open('/tmp/u.xml',encoding='utf8',errors='ignore').read(); hit=None
for n in re.findall(r'<node [^>]*>',x):
    t=' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"',n))
    b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
    if sys.argv[1].lower() in t.lower() and b:
        l,u,r,d=map(int,b.groups())
        if d>u and r>l and u>300: hit=hit or (t[:90],(l+r)//2,(u+d)//2)
print('T tap',sys.argv[1],hit)
if hit: subprocess.run(['adb','shell','input','tap',str(hit[1]),str(hit[2])])
P
}
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS 2>/dev/null
adb shell am start -a android.intent.action.VIEW -d http://10.0.2.2:8000/warmup com.android.chrome >/dev/null; sleep 22; tapon "No thanks"; sleep 3; adb exec-out screencap -p > .github/shots/warm.png
chrome http://10.0.2.2:8000/ x chrome_link; want $P/ "home page result tapped in Chrome opens the app"
chrome http://10.0.2.2:8000/x-redirect x chrome_redirect; want $P/ "result that redirects to the home page opens the app"
google() { adb shell am force-stop $P; adb shell am start -a android.intent.action.VIEW -d "https://www.google.com/search?q=mesta+chat" com.android.chrome >/dev/null; sleep 16; tapon "No thanks"; for i in 1 2 3 4 5 6 7; do adb exec-out screencap -p > .github/shots/$1_before.png; O=$(tapon "https://chat.mesta.in"); echo "$O"; case "$O" in *None*) adb shell input swipe $X $((Y+500)) $X $((Y-300)) 400; sleep 2;; *) break;; esac; done; sleep 10; adb exec-out screencap -p > .github/shots/$1_after.png; T=$(adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" | tr -d '\r'); echo "T $T"; }
google google; want $P/ "the video: Google search, tap on the chat.mesta.in result, opens the app"
adb uninstall $P >/dev/null
chrome http://10.0.2.2:8000/ x chrome_noapp 8; want com.android.chrome "without the app the link stays in the browser"
google googlenoapp; want com.android.chrome "the same Google result without the app opens the website"
for f in .github/shots/*.png; do echo "SHOT $(basename $f) $(convert $f -resize 300x -quality 55 jpg:- | base64 -w0)"; done
