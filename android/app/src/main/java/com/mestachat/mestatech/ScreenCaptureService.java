package com.mestachat.mestatech;

import android.Manifest;
import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.util.DisplayMetrics;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

/**
 * Android WebView has no getDisplayMedia. This captures the screen natively and
 * hands JPEG frames to the page, which paints them into a canvas video track.
 */
public class ScreenCaptureService extends Service {

    static final String EXTRA_CODE = "code";
    static final String EXTRA_DATA = "data";
    private static final long FRAME_INTERVAL_MS = 125;

    private MediaProjection projection;
    private VirtualDisplay display;
    private ImageReader reader;
    private HandlerThread thread;
    private long lastFrame;
    private static final long CHECK_MS = 3_000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable check = this::checkPage;
    private int unused;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || projection != null) return START_NOT_STICKY;

        NotificationChannels.create(this);
        Notification notification = new NotificationCompat.Builder(this, NotificationChannels.SCREEN)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(NotificationChannels.BRAND)
            .setContentTitle("Mesta Chat is sharing your screen")
            .setOngoing(true)
            .build();
        // Android 10+ requires this to be running before the projection is opened.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            int types = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION;
            // Keeps the call's microphone live while another app is on screen.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                types |= ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
            }
            startForeground(41, notification, types);
        } else {
            startForeground(41, notification);
        }

        Intent data = intent.getParcelableExtra(EXTRA_DATA);
        projection = getSystemService(MediaProjectionManager.class)
            .getMediaProjection(intent.getIntExtra(EXTRA_CODE, 0), data);
        if (projection == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        thread = new HandlerThread("mesta-screen");
        thread.start();
        Handler handler = new Handler(thread.getLooper());

        DisplayMetrics metrics = getResources().getDisplayMetrics();
        float scale = Math.min(1f, 1280f / Math.max(metrics.widthPixels, metrics.heightPixels));
        int width = Math.round(metrics.widthPixels * scale);
        int height = Math.round(metrics.heightPixels * scale);

        projection.registerCallback(new MediaProjection.Callback() {
            @Override
            public void onStop() {
                stopSelf();
            }
        }, handler);
        reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2);
        reader.setOnImageAvailableListener(this::onFrame, handler);
        display = projection.createVirtualDisplay("mesta-screen", width, height, metrics.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, handler);
        MainActivity.emit("mesta:screen-started");
        main.postDelayed(check, CHECK_MS);
        return START_NOT_STICKY;
    }

    /**
     * The call normally stops this service. If its page was reloaded, crashed or
     * went away without doing so, sharing ends here within seconds.
     */
    private void checkPage() {
        if (unused >= 2) {
            stopSelf();
            return;
        }
        // Counted before asking: a page that hangs or crashed never answers.
        unused++;
        MainActivity.usesSharedScreen(used -> unused = used ? 0 : 2);
        main.postDelayed(check, CHECK_MS);
    }

    /** The app was swiped away from the recent apps. */
    @Override
    public void onTaskRemoved(Intent intent) {
        stopSelf();
    }

    private void onFrame(ImageReader source) {
        try (Image image = source.acquireLatestImage()) {
            if (image == null) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastFrame < FRAME_INTERVAL_MS) return;
            lastFrame = now;

            Image.Plane plane = image.getPlanes()[0];
            ByteBuffer buffer = plane.getBuffer();
            int rowWidth = plane.getRowStride() / plane.getPixelStride();
            Bitmap padded = Bitmap.createBitmap(rowWidth, image.getHeight(), Bitmap.Config.ARGB_8888);
            padded.copyPixelsFromBuffer(buffer);
            Bitmap frame = Bitmap.createBitmap(padded, 0, 0, image.getWidth(), image.getHeight());

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            frame.compress(Bitmap.CompressFormat.JPEG, 60, out);
            String encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            MainActivity.evaluate("window.__mestaFrame && window.__mestaFrame('" + encoded + "')");
            if (frame != padded) frame.recycle();
            padded.recycle();
        }
    }

    @Override
    public void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (display != null) display.release();
        if (projection != null) projection.stop();
        if (thread != null) {
            // On its own thread, so a frame in progress is not cut off.
            if (reader != null) new Handler(thread.getLooper()).post(reader::close);
            thread.quitSafely();
        }
        display = null;
        projection = null;
        thread = null;
        reader = null;
        MainActivity.emit("mesta:screen-stopped");
        super.onDestroy();
    }
}
