import { nativePushStatus } from '@/lib/androidApp';
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fcmStatus, type FcmStatus } from '@/lib/fcm';
import { getPlatform } from '@/lib/platform';
import { capabilityLabel, probeWebPush, type WebPushCapabilities } from '@/lib/webpushCapability';
import {
  BRIDGE_CONTRACT,
  bridgeSatisfiesContract,
  inspectNativeBridge,
  inspectWebToApp,
  type BridgeReport,
  type WebToAppApi,
} from '@/lib/nativeBridge';
import {
  BRIDGE_PUSH_METHODS,
  bridgeMethodReport,
  isFreeWebToApk,
  notificationPermission,
  notificationState,
  openNotificationSettings,
  pushToken,
  requestNotificationPermission as requestNativeNotificationPermission,
  type PushTokenResult,
} from '@/lib/freewebtoapk';
import {
  getWebToAppToken,
  maskToken,
  notificationPermissionGranted,
  requestNotificationPermission,
  webtoappPlatform,
  webtoappStatus,
  type WebToAppStatus,
} from '@/lib/webtoapp';
import { toast } from 'sonner';

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-border py-2 last:border-0">
      <span className="min-w-0 flex-1 break-words text-xs text-muted-foreground">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-foreground">
        {ok !== undefined &&
          (ok ? (
            <Check className="h-3.5 w-3.5 text-primary" />
          ) : (
            <X className="h-3.5 w-3.5 text-destructive" />
          ))}
        <span className="break-all">{value}</span>
      </span>
    </div>
  );
}

function PushStatusCard() {
  const status = nativePushStatus();
  if (!status) return null;
  const yes = (value: boolean) => (value ? 'Yes' : 'NO');
  const rows: [string, string][] = [
    ['Notifications allowed', yes(status.notifications)],
    ['Full-screen calls allowed', yes(status.fullScreenCalls)],
    ['Battery unrestricted', yes(status.batteryUnrestricted)],
    ['Push token on this phone', yes(status.token)],
    ['Linked to your account for push', yes(status.oneSignal === true)],
    [
      'Last push received',
      status.lastPushAt
        ? `${new Date(status.lastPushAt).toLocaleString()} (${status.lastPushType})`
        : 'Never',
    ],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Push on this phone</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        {rows.map(([label, value]) => (
          <p key={label} className="flex justify-between gap-3">
            <span>{label}</span>
            <span className="font-medium">{value}</span>
          </p>
        ))}
      </CardContent>
    </Card>
  );
}

export default function NativeDiagnosticsPage() {
  const [report, setReport] = useState<BridgeReport | null>(null);
  const [fcm, setFcm] = useState<FcmStatus | null>(null);
  const [webtoapp, setWebtoapp] = useState<WebToAppApi | null>(null);
  const [granted, setGranted] = useState<boolean | null>(null);
  const [tokenPreview, setTokenPreview] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [registration, setRegistration] = useState<WebToAppStatus | null>(null);
  const [fwta, setFwta] = useState<{
    present: boolean;
    methods: Record<string, boolean>;
    permission: string | null;
    state: string | null;
  } | null>(null);
  const [fwtaToken, setFwtaToken] = useState<PushTokenResult | null>(null);
  const [webpush, setWebpush] = useState<WebPushCapabilities | null>(null);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    const next = inspectNativeBridge();
    setReport(next);
    setWebtoapp(inspectWebToApp());
    setFwta({
      present: isFreeWebToApk(),
      methods: bridgeMethodReport(),
      permission: notificationPermission(),
      state: notificationState(),
    });
    setGranted(await notificationPermissionGranted());
    setRegistration(await webtoappStatus());
    setFcm(await fcmStatus());
    setWebpush(await probeWebPush());
    setBusy(false);
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const copy = async () => {
    if (!report) return;
    const payload = {
      platform: getPlatform(),
      contractSatisfied: bridgeSatisfiesContract(report),
      fcmStatus: fcm,
      report,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      toast.success('Diagnostic report copied.');
    } catch {
      toast.error('Could not copy. Select the text manually.');
    }
  };

  const satisfied = report ? bridgeSatisfiesContract(report) : false;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
      <PushStatusCard />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-balance md:text-2xl">Native bridge diagnostics</h1>
          <p className="mt-1 text-sm text-muted-foreground text-pretty">
            What this build actually exposes to the page. Open this inside the Android app to see
            whether the wrapper registers a JavaScript bridge at all.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" onClick={() => void run()} disabled={busy}>
            <RefreshCw className={busy ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            <span className="ml-1.5">Re-run</span>
          </Button>
          <Button size="sm" onClick={() => void copy()} disabled={!report}>
            <Copy className="h-4 w-4" />
            <span className="ml-1.5">Copy</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Verdict</CardTitle>
          <CardDescription className="text-sm">
            Whether the FCM contract in <code className="text-xs">src/lib/fcm.ts</code> can be met here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row label="Detected platform" value={getPlatform()} />
          <Row
            label="MestaNative bridge satisfies contract"
            value={satisfied ? 'yes' : 'no'}
            ok={satisfied}
          />
          <Row
            label="FCM status"
            value={fcm ? (fcm.kind === 'active' ? 'registered' : fcm.kind) : 'checking…'}
            ok={fcm?.kind === 'active'}
          />
          {fcm && 'error' in fcm && (
            <p className="pt-2 text-xs text-muted-foreground text-pretty">{fcm.error}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Web Push capability</CardTitle>
          <CardDescription className="text-sm">
            Probed directly at runtime. Nothing here is inferred from the user agent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          <Row
            label="Runtime"
            value={webpush ? (webpush.isWebView ? 'Android WebView' : 'Browser') : 'checking…'}
          />
          <Row
            label="Secure context"
            value={webpush ? (webpush.secureContext ? 'yes' : 'no') : '…'}
            ok={webpush?.secureContext}
          />
          <Row
            label="Service Worker API"
            value={webpush ? capabilityLabel(webpush.serviceWorker) : '…'}
            ok={webpush?.serviceWorker}
          />
          <Row
            label="PushManager"
            value={webpush ? capabilityLabel(webpush.pushManager) : '…'}
            ok={webpush?.pushManager}
          />
          <Row
            label="PushManager.subscribe"
            value={webpush ? capabilityLabel(webpush.pushManagerSubscribe) : '…'}
            ok={webpush?.pushManagerSubscribe}
          />
          <Row
            label="Notification API"
            value={webpush ? capabilityLabel(webpush.notificationApi) : '…'}
            ok={webpush?.notificationApi}
          />
          <Row label="Notification permission" value={webpush?.notificationPermission ?? '…'} />
          <Row
            label="Service worker registered"
            value={webpush ? (webpush.serviceWorkerRegistration ? 'yes' : 'no') : '…'}
            ok={webpush?.serviceWorkerRegistration}
          />
          <Row
            label="Web Push usable"
            value={webpush ? (webpush.supported ? 'yes' : 'no') : '…'}
            ok={webpush?.supported}
          />
          {webpush && (
            <p className="pt-2 text-xs text-muted-foreground text-pretty">{webpush.reason}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Required bridge methods</CardTitle>
          <CardDescription className="text-sm">
            Every one of these must be a callable function on <code className="text-xs">window.MestaNative</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report ? (
            BRIDGE_CONTRACT.map((name) => {
              const method = report.contract.methods.find((m) => m.name === name);
              const ok = method?.present === true && method.type === 'function';
              return (
                <Row
                  key={name}
                  label={name}
                  value={ok ? (method?.sample ?? 'callable') : (method?.type ?? 'missing')}
                  ok={ok}
                />
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">Reading…</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Known wrapper globals</CardTitle>
          <CardDescription className="text-sm">
            Which bridge objects this WebView actually defines.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report?.candidates.map((candidate) => (
            <Row
              key={candidate.global}
              label={`window.${candidate.global}`}
              value={candidate.present ? candidate.type : 'absent'}
              ok={candidate.present}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Discovered bridge-like objects</CardTitle>
          <CardDescription className="text-sm">
            Any other global exposing token, bridge, device or push functions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report && report.discovered.length > 0 ? (
            report.discovered.map((candidate) => (
              <div key={candidate.global} className="border-b border-border py-2 last:border-0">
                <p className="text-xs font-medium text-foreground">window.{candidate.global}</p>
                {candidate.methods.map((method) => (
                  <p key={method.name} className="mt-1 break-all text-xs text-muted-foreground">
                    {method.name}() → {method.sample}
                  </p>
                ))}
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              None found. The wrapper exposes no JavaScript interface.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">FreeWebToApk native bridge</CardTitle>
          <CardDescription className="text-sm">
            Verified against the shipped APK: the JavaScript interface is
            <code className="mx-1">com.webtoapk.template.WebViewActivity$x</code>
            registered as <code className="mx-1">window.WebToApk</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {fwta && (
            <>
              <Row label="window.WebToApk" value={fwta.present ? 'present' : 'absent'} ok={fwta.present} />
              <Row
                label="getNotificationPermission()"
                value={fwta.permission ?? 'unavailable'}
                ok={fwta.permission === 'granted'}
              />
              <Row label="getNotificationState()" value={fwta.state ?? 'unavailable'} />
              {BRIDGE_PUSH_METHODS.map((name) => (
                <Row key={name} label={name} value={fwta.methods[name] ? 'yes' : 'no'} ok={fwta.methods[name]} />
              ))}
              <Row label="Push token method" value="none on bridge" ok={false} />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!fwta.methods.requestNotificationPermission}
                  onClick={() => {
                    requestNativeNotificationPermission();
                    setFwta({
                      present: isFreeWebToApk(),
                      methods: bridgeMethodReport(),
                      permission: notificationPermission(),
                      state: notificationState(),
                    });
                  }}
                >
                  Request permission
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!fwta.methods.openNotificationSettings}
                  onClick={() => openNotificationSettings()}
                >
                  Open settings
                </Button>
                <Button variant="outline" size="sm" onClick={() => setFwtaToken(pushToken())}>
                  Read token
                </Button>
              </div>

              {fwtaToken && (
                <p className="mt-2 text-xs text-muted-foreground text-pretty">
                  {fwtaToken.ok
                    ? `token ${fwtaToken.token.slice(0, 6)}…`
                    : `${fwtaToken.reason}: ${fwtaToken.detail}`}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">WebToApp JavaScript API</CardTitle>
          <CardDescription className="text-sm">
            webtoapp.design injects global functions instead of a bridge object. The token is shown
            masked only — the full value never reaches the UI or the console.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {webtoapp && (
            <>
              <Row label="getAppPlatform()" value={webtoappPlatform() ?? 'null (browser)'} />
              <Row
                label="executeWhenAppReady"
                value={String(webtoapp.executeWhenAppReady)}
                ok={webtoapp.executeWhenAppReady}
              />
              <Row
                label="getNotificationToken"
                value={String(webtoapp.getNotificationToken)}
                ok={webtoapp.getNotificationToken}
              />
              <Row
                label="notificationPermissionsGranted()"
                value={granted === null ? 'unavailable' : String(granted)}
                ok={granted === true}
              />
              <Row
                label="requestNotificationPermissions"
                value={String(webtoapp.requestNotificationPermissions)}
                ok={webtoapp.requestNotificationPermissions}
              />
              <Row
                label="Registered in push_devices"
                value={
                  registration === null
                    ? 'checking…'
                    : registration.kind === 'active'
                      ? 'yes'
                      : registration.kind
                }
                ok={registration?.kind === 'active'}
              />
              {registration && 'error' in registration && (
                <p className="pt-2 text-xs text-muted-foreground text-pretty">{registration.error}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!webtoapp.getNotificationToken}
                  onClick={async () => {
                    const result = await getWebToAppToken();
                    if (result.ok) {
                      setTokenPreview(maskToken(result.token));
                      setTokenError(null);
                    } else {
                      setTokenPreview(null);
                      setTokenError(result.error);
                    }
                  }}
                >
                  Read token
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!webtoapp.requestNotificationPermissions}
                  onClick={async () => {
                    await requestNotificationPermission(false);
                    setGranted(await notificationPermissionGranted());
                  }}
                >
                  Request permission
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => setRegistration(await webtoappStatus())}
                >
                  Re-check registration
                </Button>
              </div>

              {(tokenPreview || tokenError) && (
                <p className="mt-2 break-all text-xs text-muted-foreground">
                  {tokenPreview ? `token ${tokenPreview}` : tokenError}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Web Push (browser transport)</CardTitle>
          <CardDescription className="text-sm">
            Independent of FCM. Expected to be unavailable inside an Android WebView.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report && (
            <>
              <Row label="serviceWorker" value={String(report.webPush.serviceWorker)} ok={report.webPush.serviceWorker} />
              <Row label="PushManager" value={String(report.webPush.pushManager)} ok={report.webPush.pushManager} />
              <Row label="Notification" value={String(report.webPush.notification)} ok={report.webPush.notification} />
              <Row label="Permission" value={report.webPush.permission} />
              <Row label="Display mode standalone" value={String(report.displayMode.standalone)} />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Environment</CardTitle>
        </CardHeader>
        <CardContent>
          {report && (
            <>
              <Row label="URL" value={report.href} />
              <div className="pt-2">
                <p className="text-xs text-muted-foreground">User agent</p>
                <p className="mt-1 break-all text-xs text-foreground">{report.userAgent}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground text-pretty">
        Copy the report and share it — it states exactly which bridge methods exist on the device,
        which is the only reliable way to know what the APK builder supports.
      </p>
    </div>
  );
}
