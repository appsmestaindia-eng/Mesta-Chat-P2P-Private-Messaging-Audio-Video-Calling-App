package com.mestachat.mestatech;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.RequiresApi;

/** The full-screen ringing view, shown over the lock screen. */
public class IncomingCallActivity extends Activity {

    private static final Object WATCH = new Object();
    private static IncomingCallActivity current;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView status;
    private BroadcastReceiver unlocked;
    private Intent waiting;
    private boolean covered;
    private boolean resumed;
    private int late;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        showOverLockScreen();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        current = this;
        render();
    }

    @SuppressWarnings("deprecation")
    private void showOverLockScreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        showOverLockScreen();
        render();
    }

    private void render() {
        Intent intent = getIntent();
        boolean isGroup = intent.getBooleanExtra("isGroup", false);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.rgb(15, 15, 15));
        root.setPadding(dp(24), dp(96), dp(24), dp(48));

        root.addView(logo());
        root.addView(label(intent.getStringExtra("title"), 30, Color.WHITE));
        status = label(intent.getStringExtra("body"), 16, Color.LTGRAY);
        root.addView(status);
        waiting = null;
        View space = new View(this);
        root.addView(space, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout row = new LinearLayout(this);
        row.addView(button(isGroup ? "Dismiss" : "Decline", Color.rgb(211, 47, 47),
            () -> choose("reject", false)), weighted());
        row.addView(button(isGroup ? "Join" : "Accept", Color.rgb(46, 125, 50),
            () -> choose("accept", true)), weighted());
        root.addView(row);
        // Android 15+ draws behind the system bars; keep the buttons clear of them.
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(dp(24), dp(72) + insets.getSystemWindowInsetTop(),
                dp(24), dp(48) + insets.getSystemWindowInsetBottom());
            return insets;
        });
        setContentView(root);

        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(this::finish, 45_000);
    }

    private void choose(String extra, boolean unlock) {
        Intent source = getIntent();
        String tag = source.getStringExtra("tag");
        ChatNotifications.firstSight(this, "over:" + source.getStringExtra("callId"));
        getSystemService(NotificationManager.class).cancel(tag, 0);
        Intent action = new Intent(this, NotificationActionActivity.class)
            .setData(Uri.parse("mesta://screen/" + Uri.encode(tag) + "/" + extra))
            .putExtra("kind", "call")
            .putExtra("payload", source.getStringExtra(extra))
            .putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        KeyguardManager keyguard = getSystemService(KeyguardManager.class);
        if (unlock && (keyguard.isKeyguardLocked() || keyguard.isDeviceLocked())) {
            unlockThen(keyguard, action);
            return;
        }
        startActivity(action);
        finish();
    }

    /** The call opens behind the lock screen otherwise, where nobody sees it. */
    private void unlockThen(KeyguardManager keyguard, Intent action) {
        status.setText("Unlock your phone to answer");
        waiting = action;
        covered = false;
        late = 0;
        // Typing a PIN takes a moment; the ringing time must not cut it short.
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(this::finish, 60_000);

        // Some phones never answer the request below, but all report the unlock.
        if (unlocked != null) unregisterReceiver(unlocked);
        unlocked = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                answer(waiting);
            }
        };
        registerReceiver(unlocked, new IntentFilter(Intent.ACTION_USER_PRESENT));

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            leaveLockScreen(keyguard);
            return;
        }
        // Some phones ignore the request and keep this view on top of the lock
        // screen, so the PIN never appears.
        handler.postDelayed(() -> {
            boolean old = Build.VERSION.SDK_INT <= Build.VERSION_CODES.P;
            if (waiting != null && (old || !covered)) leaveLockScreen(keyguard);
        }, 1_000);
        watchUnlock(keyguard);
        askForUnlock(keyguard);
    }

    @RequiresApi(Build.VERSION_CODES.O)
    private void askForUnlock(KeyguardManager keyguard) {
        keyguard.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override
            public void onDismissSucceeded() {
                answer(waiting);
            }

            @Override
            public void onDismissError() {
                if (!keyguard.isKeyguardLocked()) answer(waiting);
                else if (waiting != null) leaveLockScreen(keyguard);
            }
        });
    }

    /** Gives the screen back to the lock screen, which then takes the PIN itself. */
    @SuppressWarnings("deprecation")
    private void leaveLockScreen(KeyguardManager keyguard) {
        if (isFinishing()) return;
        if (!keyguard.isKeyguardLocked()) {
            answer(waiting);
            return;
        }
        covered = true;
        Toast.makeText(getApplicationContext(), "Unlock your phone to answer", Toast.LENGTH_LONG).show();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) setShowWhenLocked(false);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        watchUnlock(keyguard);
    }

    /** The unlock itself is the signal; not every phone announces it. */
    private void watchUnlock(KeyguardManager keyguard) {
        handler.removeCallbacksAndMessages(WATCH);
        handler.postAtTime(() -> {
            if (waiting == null) return;
            if (keyguard.isKeyguardLocked()) watchUnlock(keyguard);
            else answer(waiting);
        }, WATCH, SystemClock.uptimeMillis() + 400);
    }

    /** The PIN screen takes the focus when it opens over this view. */
    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (waiting != null && !focused) covered = true;
    }

    private void answer(Intent action) {
        if (action == null || isFinishing()) return;
        // Android 10+ only opens the app from a view that is on the screen again.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !resumed && late++ < 10) {
            watchUnlock(getSystemService(KeyguardManager.class));
            return;
        }
        waiting = null;
        startActivity(action);
        finish();
    }

    static void dismiss(String callId) {
        IncomingCallActivity activity = current;
        if (activity == null || !callId.equals(activity.getIntent().getStringExtra("callId"))) return;
        activity.runOnUiThread(activity::finish);
    }

    static boolean isShowing(String callId) {
        IncomingCallActivity activity = current;
        return activity != null && !activity.isFinishing()
            && callId.equals(activity.getIntent().getStringExtra("callId"));
    }

    static void dismissCurrent() {
        IncomingCallActivity activity = current;
        if (activity != null) activity.runOnUiThread(activity::finish);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (unlocked != null) unregisterReceiver(unlocked);
        unlocked = null;
        if (current == this) current = null;
        super.onDestroy();
    }

    /** The Mesta mark on a white disc, as on the home screen. */
    private ImageView logo() {
        ImageView view = new ImageView(this);
        GradientDrawable disc = new GradientDrawable();
        disc.setShape(GradientDrawable.OVAL);
        disc.setColor(Color.WHITE);
        view.setBackground(disc);
        view.setImageResource(R.mipmap.ic_launcher_foreground);
        view.setScaleType(ImageView.ScaleType.FIT_CENTER);
        view.setContentDescription("Mesta Chat");
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(dp(112), dp(112));
        params.bottomMargin = dp(20);
        view.setLayoutParams(params);
        return view;
    }

    private TextView label(String text, int size, int color) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(size);
        view.setTextColor(color);
        view.setGravity(Gravity.CENTER);
        view.setPadding(0, dp(8), 0, dp(8));
        return view;
    }

    private Button button(String text, int color, Runnable onClick) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(Color.WHITE);
        button.getBackground().setTint(color);
        button.setOnClickListener(view -> onClick.run());
        return button;
    }

    private LinearLayout.LayoutParams weighted() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, dp(64), 1f);
        params.setMargins(dp(8), 0, dp(8), 0);
        return params;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
