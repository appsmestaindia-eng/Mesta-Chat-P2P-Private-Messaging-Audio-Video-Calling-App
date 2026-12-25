P=com.mestachat.mestatech
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r -g android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell am start -W -n $P/.MainActivity
sleep 1; adb exec-out screencap -p > s1.png
sleep 14; adb exec-out screencap -p > s2.png
echo "== ui"; adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | head -20
echo "== share"
adb shell am start -W -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT shared -n $P/.MainActivity | grep Status
sleep 3; echo "== pid $(adb shell pidof $P)"
echo "== crashes"; adb logcat -d -b crash | tail -30
echo "== onesignal"; adb logcat -d | grep -iE "onesignal" | grep -iE " E | W |exception|error" | cut -c1-200 | head -15
echo "== js"; adb logcat -d | grep -E "Capacitor/Console" | cut -c1-220 | head -15
adb shell am force-stop $P
echo "== tests"
adb shell am instrument -w -e class $P.PushHandlerTest $P.test/androidx.test.runner.AndroidJUnitRunner | tee t.txt
grep -q "^OK (" t.txt
