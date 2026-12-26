package com.mestachat.mestatech;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Saves a file from a chat where the gallery, the music player and the file
 * manager find it. The page hands it over in parts.
 */
final class DownloadSaver {
    private static final String FOLDER = "Mesta Chat";
    private static final Map<String, DownloadSaver> OPEN = new ConcurrentHashMap<>();

    private final Context context;
    private final String token = UUID.randomUUID().toString();
    private final String mime;
    private final long size;
    private String name;
    private String folder;
    private OutputStream out;
    private Uri uri;
    private File file;
    private long written;
    private long shownAt;

    private DownloadSaver(Context context, String name, String mime, long size) {
        this.context = context.getApplicationContext();
        String type = mime == null ? "" : mime.split(";")[0].trim().toLowerCase(Locale.ROOT);
        this.mime = type.contains("/") ? type : "application/octet-stream";
        this.size = size;
        this.name = cleanName(name, this.mime);
    }

    /** Android 10 and newer let an app add its own files without asking. */
    static boolean allowed(Context context) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            || ContextCompat.checkSelfPermission(context, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    static String begin(Context context, String name, String mime, long size) {
        if (!allowed(context)) return null;
        DownloadSaver saver = new DownloadSaver(context, name, mime, size);
        try {
            saver.open();
        } catch (IOException | RuntimeException e) {
            saver.discard();
            return null;
        }
        OPEN.put(saver.token, saver);
        saver.showProgress(true);
        return saver.token;
    }

    static boolean append(String token, String base64) {
        DownloadSaver saver = OPEN.get(token);
        if (saver == null) return false;
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            saver.out.write(bytes);
            saver.written += bytes.length;
            saver.showProgress(false);
            return true;
        } catch (IOException | RuntimeException e) {
            // Usually a full phone. The page then calls abort.
            return false;
        }
    }

    /** The folder the file is in now, or a text that starts with "error:". */
    static String finish(String token) {
        DownloadSaver saver = OPEN.remove(token);
        if (saver == null) return "error:The download is no longer open.";
        try {
            saver.out.close();
            if (saver.written != saver.size) throw new IOException("incomplete");
            saver.publish();
            return saver.folder + "/" + FOLDER;
        } catch (IOException | RuntimeException e) {
            saver.discard();
            return "error:The file could not be saved. Check the free space on this phone.";
        }
    }

    static void abort(String token) {
        DownloadSaver saver = OPEN.remove(token);
        if (saver != null) saver.discard();
    }

    private void open() throws IOException {
        if (mime.startsWith("image/")) folder = Environment.DIRECTORY_PICTURES;
        else if (mime.startsWith("video/")) folder = Environment.DIRECTORY_MOVIES;
        else if (mime.startsWith("audio/")) folder = Environment.DIRECTORY_MUSIC;
        else folder = Environment.DIRECTORY_DOWNLOADS;

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            openFile();
            return;
        }
        try {
            insert();
        } catch (IOException | RuntimeException e) {
            // Some types are refused by the media collections, never by Downloads.
            if (Environment.DIRECTORY_DOWNLOADS.equals(folder)) throw e;
            discard();
            folder = Environment.DIRECTORY_DOWNLOADS;
            insert();
        }
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private void insert() throws IOException {
        Uri collection;
        if (Environment.DIRECTORY_PICTURES.equals(folder)) {
            collection = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        } else if (Environment.DIRECTORY_MOVIES.equals(folder)) {
            collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        } else if (Environment.DIRECTORY_MUSIC.equals(folder)) {
            collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        } else {
            collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
        }
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, folder + "/" + FOLDER);
        // Hidden from other apps until the last part is written.
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        ContentResolver resolver = context.getContentResolver();
        uri = resolver.insert(collection, values);
        if (uri == null) throw new IOException("no entry");
        out = resolver.openOutputStream(uri);
        if (out == null) throw new IOException("no stream");
    }

    @SuppressWarnings("deprecation")
    private void openFile() throws IOException {
        File directory = new File(Environment.getExternalStoragePublicDirectory(folder), FOLDER);
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("no folder");
        int dot = name.lastIndexOf('.');
        String stem = dot > 0 ? name.substring(0, dot) : name;
        String ending = dot > 0 ? name.substring(dot) : "";
        file = new File(directory, name);
        for (int i = 1; !file.createNewFile(); i++) file = new File(directory, stem + " (" + i + ")" + ending);
        name = file.getName();
        out = new FileOutputStream(file);
    }

    private void publish() throws IOException {
        if (file != null) {
            MediaScannerConnection.scanFile(
                context, new String[] { file.getPath() }, new String[] { mime }, (path, found) -> showDone(found));
            return;
        }
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        if (context.getContentResolver().update(uri, values, null, null) < 1) throw new IOException("not published");
        showDone(uri);
    }

    private void discard() {
        try {
            if (out != null) out.close();
        } catch (IOException ignored) {
            // It is deleted next.
        }
        try {
            if (uri != null) context.getContentResolver().delete(uri, null, null);
        } catch (RuntimeException ignored) {
            // Android clears unfinished entries by itself.
        }
        if (file != null) file.delete();
        out = null;
        uri = null;
        file = null;
        manager().cancel(tag(), 0);
    }

    private void showProgress(boolean first) {
        long now = SystemClock.elapsedRealtime();
        if (!first && now - shownAt < 500) return;
        shownAt = now;
        int percent = size > 0 ? (int) (100 * written / size) : 0;
        show(notification(android.R.drawable.stat_sys_download)
            .setContentTitle("Downloading " + percent + "%")
            .setProgress(100, percent, false)
            .setOngoing(true)
            .build());
    }

    private void showDone(Uri saved) {
        NotificationCompat.Builder builder = notification(android.R.drawable.stat_sys_download_done)
            .setContentTitle("Download complete")
            .setAutoCancel(true);
        if (saved != null) {
            Intent view = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(saved, mime)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            builder.setContentIntent(PendingIntent.getActivity(context, token.hashCode(), view,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
        show(builder.build());
    }

    private NotificationCompat.Builder notification(int icon) {
        return new NotificationCompat.Builder(context, NotificationChannels.DOWNLOADS)
            .setSmallIcon(icon)
            .setColor(NotificationChannels.BRAND)
            .setContentText(name)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW);
    }

    private void show(Notification notification) {
        NotificationChannels.create(context);
        manager().notify(tag(), 0, notification);
    }

    private NotificationManager manager() {
        return context.getSystemService(NotificationManager.class);
    }

    private String tag() {
        return "download:" + token;
    }

    private static String cleanName(String name, String mime) {
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        while (clean.startsWith(".")) clean = clean.substring(1);
        if (clean.isEmpty()) clean = "mesta-file";
        int dot = clean.lastIndexOf('.');
        String ending = dot > 0 ? clean.substring(dot) : "";
        if (ending.length() < 2 || ending.length() > 10) {
            String guess = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
            ending = guess == null ? "" : "." + guess;
            if (!ending.isEmpty()) clean += ending;
        }
        // File systems stop at 255 bytes; a name in Hindi needs three per letter.
        if (clean.length() > 80) clean = clean.substring(0, 80 - ending.length()) + ending;
        return clean;
    }
}
