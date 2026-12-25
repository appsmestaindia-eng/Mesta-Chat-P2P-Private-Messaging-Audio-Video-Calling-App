adb logcat -c; timeout 900 node .github/e2e/run.mjs || echo "FAIL script ended early"
adb logcat -d | grep -iE "Capacitor/Console|chromium.*(error|reply)|ReplyService|AndroidRuntime" | tail -25 | cut -c1-260 | sed 's/^/LOG /'
sudo apt-get install -y -q imagemagick >/dev/null 2>&1; cd .github/shots
for f in *.png; do echo "SHOT $f $(convert $f -resize 300x -quality 55 jpg:- | base64 -w0)"; done
