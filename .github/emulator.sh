P=com.mestachat.mestatech
T=$P.test/androidx.test.runner.AndroidJUnitRunner
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r -g android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w -e class $P.PushHandlerTest $T | tee t.txt
grep -q "^OK (" t.txt || exit 1
adb shell am instrument -w -e pushUser emulator-test-path-b -e class $P.PushHandlerTest#linkTestId $T
adb shell am start -W -n $P/.MainActivity | grep Status
sleep 1; adb exec-out screencap -p > s1.png
sleep 40; adb exec-out screencap -p > s2.png
sudo apt-get install -y -q imagemagick >/dev/null 2>&1
for s in s1 s2; do convert $s.png -resize 360x -quality 60 $s.jpg; echo "SHOT $s $(base64 -w0 $s.jpg)"; done
adb shell input keyevent HOME; sleep 5; adb shell am kill $P; sleep 2
echo "CLOSED pid=[$(adb shell pidof $P)]"
adb shell input keyevent SLEEP; sleep 2; echo "SCREEN $(adb shell dumpsys power | grep -m1 mWakefulness=)"
for i in $(seq 1 70); do
  adb shell dumpsys notification --noredact > n.txt
  if grep -q "tag=call:" n.txt; then
    echo "ARRIVED"; grep -E "tag=chat:g-test|tag=call:|android.title=|android.text=|conversationTitle|fullscreenIntent|fullScreenIntent" n.txt | cut -c1-230 | head -30
    sleep 3; echo "SCREEN $(adb shell dumpsys power | grep -m1 mWakefulness=)"
    adb shell dumpsys activity activities | grep -E "ResumedActivity" | head -3
    adb exec-out screencap -p > s3.png; convert s3.png -resize 360x -quality 60 s3.jpg; echo "SHOT s3 $(base64 -w0 s3.jpg)"
    break
  fi
  sleep 4
done
