adb logcat -c; timeout 1500 node .github/e2e/$SUITE.mjs || echo "FAIL script ended early"
adb logcat -d | grep -iE "Capacitor/Console|chromium.*error|AndroidRuntime" | tail -20 | cut -c1-260 | sed 's/^/LOG /'
cd .github/shots
for f in *.png; do [ -f "${f// /_}" ] || mv "$f" "${f// /_}"; done; for f in *.png; do echo "SHOT $f $(convert $f -resize 300x -quality 55 jpg:- | base64 -w0)"; done
