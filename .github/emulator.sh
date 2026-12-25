P=com.mestachat.mestatech
T=$P.test/androidx.test.runner.AndroidJUnitRunner
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r -g android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
sudo apt-get install -y -q imagemagick >/dev/null 2>&1
adb logcat -c
(for i in $(seq 1 90); do if adb logcat -d -s MestaTest | grep -q "ring screen after"; then sleep 3; adb exec-out screencap -p > s1.png; break; fi; sleep 1; done) &
adb shell am instrument -w -e class $P.PushHandlerTest#callWakesASleepingPhone $T | tee t.txt
adb logcat -d | grep -iE "MestaTest|full.?screen.?intent|FSI|IncomingCallActivity|Background activity" | cut -c1-240 | tail -40
wait; convert s1.png -resize 360x -quality 60 s1.jpg && echo "SHOT s1 $(base64 -w0 s1.jpg)"
adb shell input keyevent WAKEUP; adb shell wm dismiss-keyguard
adb shell am instrument -w -e class $P.PushHandlerTest $T | tee t2.txt
grep -q "^OK (" t.txt && grep -q "^OK (" t2.txt
