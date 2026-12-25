package com.mestachat.mestatech;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/**
 * Opens Android's share sheet for the page. Android's web view has no
 * navigator.share, so without this an invite could only be copied.
 */
final class OutgoingShare {

    private static File file;
    private static String mime;

    private OutgoingShare() {}

    /** Starts a file; its content follows in pieces. */
    static synchronized boolean begin(Context context, String name, String type) {
        File dir = new File(context.getCacheDir(), "shared-out");
        File[] old = dir.listFiles();
        if (old != null) for (File each : old) each.delete();
        if (!dir.isDirectory() && !dir.mkdirs()) return false;
        String safe = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        if (safe.isEmpty() || safe.startsWith(".")) safe = "file" + safe;
        if (safe.length() > 120) safe = safe.substring(safe.length() - 120);
        file = new File(dir, safe);
        mime = type == null || type.isEmpty() ? "application/octet-stream" : type;
        return true;
    }

    static synchronized boolean append(String base64) {
        if (file == null) return false;
        try (FileOutputStream output = new FileOutputStream(file, true)) {
            output.write(Base64.decode(base64, Base64.DEFAULT));
            return true;
        } catch (IOException | IllegalArgumentException e) {
            return false;
        }
    }

    static synchronized boolean open(Activity activity, String title, String text) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain");
        if (title != null && !title.isEmpty()) send.putExtra(Intent.EXTRA_SUBJECT, title);
        if (text != null && !text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
        if (file != null) {
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", file);
            send.setType(mime).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            // The share sheet needs this to show the picture and pass on the right to read it.
            send.setClipData(ClipData.newRawUri("", uri));
            file = null;
        }
        try {
            activity.startActivity(Intent.createChooser(send, null));
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }
}
