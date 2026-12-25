P=com.mestachat.mestatech
T=$P.test/androidx.test.runner.AndroidJUnitRunner
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r -g android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb shell am instrument -w -e class $P.PushHandlerTest $T | tee t.txt
grep -q "^OK (" t.txt || exit 1
adb shell am instrument -w -e pushUser emulator-test-path-a -e class $P.PushHandlerTest#linkTestId $T
adb shell am start -W -n $P/.MainActivity | grep Status
sleep 1; adb exec-out screencap -p > s1.png
sleep 40; adb exec-out screencap -p > s2.png
sudo apt-get install -y -q imagemagick >/dev/null 2>&1
for s in s1 s2; do convert $s.png -resize 360x -quality 60 $s.jpg; echo "SHOT $s $(base64 -w0 $s.jpg)"; done
adb shell input keyevent HOME; sleep 5; adb shell am kill $P; sleep 2
echo "CLOSED pid=[$(adb shell pidof $P)]"
for i in $(seq 1 60); do
  adb shell dumpsys notification --noredact > n.txt
  if grep -q "pkg=$P" n.txt; then
    sleep 12; adb shell dumpsys notification --noredact > n.txt
    echo "ARRIVED"; grep -A60 "pkg=$P" n.txt | grep -E "tag=|android.title=|android.text=|conversationTitle|fullScreenIntent=|channel=|sender=|text=" | cut -c1-260 | head -40
    adb exec-out screencap -p > s3.png; convert s3.png -resize 360x -quality 60 s3.jpg; echo "SHOT s3 $(base64 -w0 s3.jpg)"
    break
  fi
  sleep 5
done
