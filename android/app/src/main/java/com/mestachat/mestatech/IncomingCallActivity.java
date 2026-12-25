package com.mestachat.mestatech;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The full-screen ringing view, shown over the lock screen. */
public class IncomingCallActivity extends Activity {

    private static IncomingCallActivity current;
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        current = this;
        render();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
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

        root.addView(label(intent.getStringExtra("title"), 30, Color.WHITE));
        root.addView(label(intent.getStringExtra("body"), 16, Color.LTGRAY));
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
        getSystemService(NotificationManager.class).cancel(tag, 0);
        Intent action = new Intent(this, NotificationActionActivity.class)
            .setData(Uri.parse("mesta://screen/" + Uri.encode(tag) + "/" + extra))
            .putExtra("kind", "call")
            .putExtra("payload", source.getStringExtra(extra))
            .putExtra("tag", tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        KeyguardManager keyguard = getSystemService(KeyguardManager.class);
        if (unlock && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && keyguard.isKeyguardLocked()) {
            keyguard.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override
                public void onDismissSucceeded() {
                    startActivity(action);
                    finish();
                }
            });
            return;
        }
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
        if (current == this) current = null;
        super.onDestroy();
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
