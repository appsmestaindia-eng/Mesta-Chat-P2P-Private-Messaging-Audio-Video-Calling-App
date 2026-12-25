P=com.mestachat.mestatech
js() { node .github/cdp.mjs "$1"; }
adb logcat -c
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n $P/.MainActivity | grep Status; sleep 15
# close the one-time "Show incoming calls" question
tap() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/u.xml > u.xml
  python3 - "$@" <<'PY'
import re,sys
x=open('u.xml',errors='ignore').read()
for want in sys.argv[1:]:
    for m in re.finditer(r'<node [^>]*?text="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x):
        if m[1].lower()==want.lower():
            print((int(m[2])+int(m[4]))//2,(int(m[3])+int(m[5]))//2); sys.exit()
PY
}
XY=$(tap "Not now"); [ -n "$XY" ] && adb shell input tap $XY; sleep 2
adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof $P)
js 'window.__ev=[];["mesta:pip","mesta:pip-exit","mesta:screen-started","mesta:screen-stopped","mesta:screen-denied"].forEach(n=>addEventListener(n,()=>__ev.push(n)));
window.__share=(async()=>{const s=await navigator.mediaDevices.getDisplayMedia({video:true});const a=new RTCPeerConnection(),b=new RTCPeerConnection();window.__a=a;window.__b=b;
a.onicecandidate=e=>e.candidate&&b.addIceCandidate(e.candidate);b.onicecandidate=e=>e.candidate&&a.addIceCandidate(e.candidate);
const v=document.createElement("video");v.muted=true;v.playsInline=true;window.__v=v;b.ontrack=e=>{v.srcObject=new MediaStream([e.track]);v.play()};
window.__t=s.getVideoTracks()[0];window.__t.onended=()=>__ev.push("ended");a.addTrack(__t,s);await a.setLocalDescription(await a.createOffer());await b.setRemoteDescription(a.localDescription);await b.setLocalDescription(await b.createAnswer());await a.setRemoteDescription(b.localDescription);__ev.push("connected")})().catch(e=>__ev.push("ERR "+e.message));
MestaNative.setCallActive(true);"call active"'
for i in 1 2 3 4 5 6; do sleep 3; XY=$(tap "Start now" "Share screen" "Share entire screen" "Next" "Start"); echo "consent [$XY]"; [ -z "$XY" ] && [ $i -gt 2 ] && break; [ -n "$XY" ] && adb shell input tap $XY; done
sleep 5
FR='(async()=>{let n=0;(await __b.getStats()).forEach(s=>{if(s.type==="inbound-rtp")n=s.framesDecoded});return JSON.stringify({frames:n,size:__v.videoWidth+"x"+__v.videoHeight,window:innerWidth+"x"+innerHeight,vis:document.visibilityState,ev:__ev})})()'
SNAP='(()=>{const c=document.createElement("canvas");c.width=270;c.height=Math.round(270*__v.videoHeight/__v.videoWidth);c.getContext("2d").drawImage(__v,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.6).split(",")[1]})()'
echo "SHARING $(js "$FR")"
adb shell input keyevent HOME; sleep 5
echo "PIP $(adb shell dumpsys activity activities | grep -E "windowingMode=pinned|mode=pinned" | grep -m1 -c mestachat)"
echo "AFTER_HOME $(js "$FR")"
adb shell am start -a android.settings.SETTINGS >/dev/null; sleep 8
echo "OTHER_APP $(js "$FR")"
echo "SHOT received $(js "$SNAP")"
sudo apt-get install -y -q imagemagick >/dev/null 2>&1
adb exec-out screencap -p > s.png; convert s.png -resize 300x -quality 60 s.jpg; echo "SHOT phone $(base64 -w0 s.jpg)"
js '__t.stop();"stopped"'; sleep 3
echo "SERVICE_AFTER_STOP $(adb shell dumpsys activity services $P | grep -c ScreenCaptureService)"
js 'MestaNative.setCallActive(false);"ended"'; sleep 4
echo "PIP_AFTER_END $(adb shell dumpsys activity activities | grep -E "windowingMode=pinned|mode=pinned" | grep -c mestachat)"
echo "FINAL $(js 'JSON.stringify(__ev)')"
echo "CRASHES $(adb logcat -d | grep -c 'FATAL EXCEPTION')"; adb logcat -d | grep -A12 'FATAL EXCEPTION' | cut -c1-200 | head -30
