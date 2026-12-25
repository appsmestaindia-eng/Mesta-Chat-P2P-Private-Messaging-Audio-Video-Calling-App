package com.mestachat.mestatech;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Holds what another app shared until the page has picked it up. */
final class IncomingShare {

    private static final long MAX_BYTES = 25L * 1024 * 1024;
    private static final int MAX_FILES = 10;
    static final int CHUNK = 240 * 1024;

    static boolean matches(Intent intent) {
        return Intent.ACTION_SEND.equals(intent.getAction())
            || Intent.ACTION_SEND_MULTIPLE.equals(intent.getAction());
    }

    @SuppressWarnings("deprecation")
    static void save(Context context, Intent intent, Runnable done) {
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) uris.add(uri);
        } else {
            ArrayList<Uri> many = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (many != null) uris.addAll(many);
        }
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String fallbackType = intent.getType();

        new Thread(() -> {
            File dir = directory(context);
            JSONArray files = new JSONArray();
            for (Uri uri : uris) {
                if (files.length() >= MAX_FILES) break;
                // Content URIs only: a file path could point back into this app's own data.
                if (!"content".equals(uri.getScheme())) continue;
                File target = new File(dir, String.valueOf(files.length()));
                try {
                    if (!copy(context, uri, target)) continue;
                    String name = name(context, uri);
                    String type = type(context, uri, name, fallbackType);
                    if (type.matches("image/(hei[cf].*|avif)") && toJpeg(target)) {
                        type = "image/jpeg";
                        name = name.replaceAll("\\.[^.]*$", "") + ".jpg";
                    }
                    files.put(new JSONObject()
                        .put("name", name)
                        .put("type", type)
                        .put("size", target.length()));
                } catch (IOException | JSONException | SecurityException ignored) {
                    target.delete();
                }
            }
            try {
                JSONObject share = new JSONObject()
                    .put("files", files)
                    .put("title", title == null ? "" : title)
                    .put("text", text == null ? "" : text.toString());
                MestaBridge.prefs(context).edit().putString("share", share.toString()).apply();
                done.run();
            } catch (JSONException ignored) {
                // Nothing usable was shared.
            }
        }).start();
    }

    static String read(Context context, int index, int offset) {
        File file = new File(directory(context), String.valueOf(index));
        try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
            long left = input.length() - offset;
            if (left <= 0) return "";
            byte[] bytes = new byte[(int) Math.min(CHUNK, left)];
            input.seek(offset);
            input.readFully(bytes);
            return Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (IOException e) {
            return "";
        }
    }

    static void clear(Context context) {
        File[] files = directory(context).listFiles();
        if (files != null) for (File file : files) file.delete();
    }

    private static File directory(Context context) {
        File dir = new File(context.getCacheDir(), "shared");
        dir.mkdirs();
        return dir;
    }

    private static boolean copy(Context context, Uri uri, File target) throws IOException {
        try (InputStream input = context.getContentResolver().openInputStream(uri);
             OutputStream output = new FileOutputStream(target)) {
            if (input == null) return false;
            byte[] buffer = new byte[64 * 1024];
            long total = 0;
            int read;
            while ((read = input.read(buffer)) > 0) {
                total += read;
                if (total > MAX_BYTES) {
                    target.delete();
                    return false;
                }
                output.write(buffer, 0, read);
            }
            return true;
        }
    }

    /** Phone cameras can save HEIC, which no chat page can show. */
    private static boolean toJpeg(File file) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return false;
        try {
            Bitmap photo = ImageDecoder.decodeBitmap(ImageDecoder.createSource(file), (decoder, info, source) -> {
                decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                int longest = Math.max(info.getSize().getWidth(), info.getSize().getHeight());
                if (longest > 4096) decoder.setTargetSampleSize((longest + 4095) / 4096);
            });
            ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
            if (!photo.compress(Bitmap.CompressFormat.JPEG, 92, jpeg)) return false;
            photo.recycle();
            try (FileOutputStream output = new FileOutputStream(file)) {
                jpeg.writeTo(output);
            }
            return true;
        } catch (IOException | RuntimeException | OutOfMemoryError e) {
            return false; // It is still sent, as a document.
        }
    }

    /** Some apps only say "image/*"; then the file name knows more. */
    private static String type(Context context, Uri uri, String name, String fallback) {
        String type = context.getContentResolver().getType(uri);
        if (type != null && !type.contains("*") && !type.equals("application/octet-stream")) return type;
        int dot = name.lastIndexOf('.');
        String known = dot < 0 ? null : MimeTypeMap.getSingleton()
            .getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase(Locale.ROOT));
        if (known != null) return known;
        return type != null ? type : fallback == null ? "" : fallback;
    }

    private static String name(Context context, Uri uri) {
        try (Cursor cursor = context.getContentResolver().query(
                uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) return cursor.getString(0);
        }
        return "file";
    }
}
