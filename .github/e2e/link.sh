P=com.mestachat.mestatech
adb install -r -g $APK; adb shell pm verify-app-links --re-verify $P; sleep 25
S=$(adb shell pm get-app-links $P | tr -d '\r'); echo "$S" | sed 's/^/T /'
echo "$S" | grep -q "chat.mesta.in: verified" && echo "PASS 2 Android has verified chat.mesta.in for the signed app" || echo "FAIL 2 not verified"
open() { adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "$1" | tr -d '\r' | sed 's/^/T /'; sleep ${2:-6}; T=$(adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"); case "$T" in *$P/*) echo "PASS 2 $1 opens the app ($3)";; *) echo "FAIL 2 $1 opened $T ($3)";; esac; adb exec-out screencap -p > .github/shots/$4.png; }
mkdir -p .github/shots
adb shell am force-stop $P; open https://chat.mesta.in/app 9 "app closed" link_closed
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/app 4 "app in the background" link_warm
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/invite/TEST123 4 "invite link" link_invite
adb shell input keyevent HOME; sleep 1; open https://chat.mesta.in/app/ 4 "with a slash" link_slash
# a tap in another app: the link in a text message
adb shell am start -a android.intent.action.SENDTO -d sms:5550100 --es sms_body https://chat.mesta.in/app >/dev/null; sleep 5; adb exec-out screencap -p > .github/shots/link_sms.png
for f in .github/shots/*.png; do echo "SHOT $(basename $f) $(convert $f -resize 300x -quality 55 jpg:- | base64 -w0)"; done
