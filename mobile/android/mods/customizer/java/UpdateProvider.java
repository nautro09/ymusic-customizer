package com.ymusic.lab;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/** Serves only the verified update APK to Android's package installer. */
public final class UpdateProvider extends ContentProvider {
    static final String AUTHORITY = "ru.yandex.music.ymc.update";
    static final String FILE_NAME = "update.apk";
    static final String TYPE = "application/vnd.android.package-archive";
    private static final Pattern VERSION = Pattern.compile("^[0-9]{1,4}(?:\\.[0-9]{1,4}){1,3}$");

    static File directory(Context context) {
        return new File(context.getCacheDir(), "ymc-update");
    }

    static File file(Context context) {
        return new File(directory(context), FILE_NAME);
    }

    static Uri uri() {
        return Uri.parse("content://" + AUTHORITY + "/" + FILE_NAME);
    }

    private static boolean same(Uri uri) {
        return uri != null && uri().equals(uri);
    }

    private String displayName(String version) {
        if (version != null && VERSION.matcher(version).matches()) {
            return Updates.ASSET_PREFIX + version + Updates.ASSET_SUFFIX;
        }
        return "YMusic-Customizer-Android.apk";
    }

    private String storedVersion() {
        File marker = new File(UpdateProvider.directory(getContext()), "update.version");
        if (!marker.isFile() || marker.length() <= 0 || marker.length() > 32) return null;
        try (FileInputStream input = new FileInputStream(marker)) {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[32];
            int read;
            while ((read = input.read(buffer)) != -1) {
                if (output.size() + read > 32) return null;
                output.write(buffer, 0, read);
            }
            return new String(output.toByteArray(), StandardCharsets.UTF_8).trim();
        } catch (IOException ignored) {
            return null;
        }
    }

    @Override public boolean onCreate() { return true; }

    @Override public String getType(Uri uri) {
        return same(uri) ? TYPE : null;
    }

    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!same(uri) || !"r".equals(mode)) throw new FileNotFoundException();
        File apk = file(getContext());
        if (!apk.isFile()) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(apk, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection,
                                 String[] selectionArgs, String sortOrder) {
        if (!same(uri)) return null;
        if (projection == null) {
            projection = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        }
        MatrixCursor cursor = new MatrixCursor(projection, 1);
        MatrixCursor.RowBuilder row = cursor.newRow();
        String name = displayName(storedVersion());
        File apk = file(getContext());
        for (String column : projection) {
            if (OpenableColumns.SIZE.equals(column)) row.add(apk.length());
            else row.add(OpenableColumns.DISPLAY_NAME.equals(column) ? name : null);
        }
        return cursor;
    }

    @Override public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException();
    }

    @Override public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }

    @Override public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException();
    }
}
