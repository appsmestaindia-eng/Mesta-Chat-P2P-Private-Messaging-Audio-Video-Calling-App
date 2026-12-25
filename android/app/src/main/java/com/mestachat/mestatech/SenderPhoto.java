package com.mestachat.mestatech;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.Looper;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** The sender's round profile photo for a notification, kept on the phone after the first time. */
final class SenderPhoto {

    private static final int SIZE = 192;
    private static final int MAX_BYTES = 3_000_000;

    private SenderPhoto() {}

    /** Null when there is no photo. A slow network never holds a message back for long. */
    static Bitmap get(Context context, String address) {
        if (address == null || !address.startsWith("https://")) return null;
        File file = new File(context.getCacheDir(), "face-" + Integer.toHexString(address.hashCode()) + ".png");
        if (file.exists()) return BitmapFactory.decodeFile(file.getPath());
        if (Looper.myLooper() == Looper.getMainLooper()) return null;
        try {
            Bitmap face = round(download(address));
            if (face == null) return null;
            try (OutputStream out = new FileOutputStream(file)) {
                face.compress(Bitmap.CompressFormat.PNG, 100, out);
            }
            return face;
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private static Bitmap download(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(1500);
        connection.setReadTimeout(1500);
        try (InputStream in = connection.getInputStream()) {
            java.io.ByteArrayOutputStream all = new java.io.ByteArrayOutputStream();
            byte[] part = new byte[16_384];
            long until = System.currentTimeMillis() + 2500;
            for (int n; (n = in.read(part)) > 0; ) {
                all.write(part, 0, n);
                if (all.size() > MAX_BYTES || System.currentTimeMillis() > until) return null;
            }
            byte[] bytes = all.toByteArray();
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
            options.inSampleSize = Math.max(1, Math.min(options.outWidth, options.outHeight) / SIZE);
            options.inJustDecodeBounds = false;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
        } finally {
            connection.disconnect();
        }
    }

    private static Bitmap round(Bitmap source) {
        if (source == null) return null;
        float scale = (float) SIZE / Math.min(source.getWidth(), source.getHeight());
        Matrix matrix = new Matrix();
        matrix.setScale(scale, scale);
        matrix.postTranslate((SIZE - source.getWidth() * scale) / 2, (SIZE - source.getHeight() * scale) / 2);
        BitmapShader shader = new BitmapShader(source, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        shader.setLocalMatrix(matrix);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        paint.setShader(shader);
        Bitmap result = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        new Canvas(result).drawCircle(SIZE / 2f, SIZE / 2f, SIZE / 2f, paint);
        return result;
    }
}
