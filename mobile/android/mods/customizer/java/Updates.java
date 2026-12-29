package com.ymusic.lab;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.os.Build;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/** GitHub Releases update feed and verified APK download for Customizer. */
final class Updates {
    static final String REPO = "nautro09/ymusic-customizer";
    static final String API = "https://api.github.com/repos/" + REPO + "/releases?per_page=50";
    static final String ASSET_PREFIX = "YMusic-Customizer-Android-";
    static final String ASSET_SUFFIX = ".apk";
    static final long MAX_APK = 180L * 1024L * 1024L;
    static final int MAX_API = 4 * 1024 * 1024;
    static final Pattern VERSION = Pattern.compile("^[0-9]{1,4}(?:\\.[0-9]{1,4}){1,3}$");
    static final Pattern ASSET = Pattern.compile(
        "^" + Pattern.quote(ASSET_PREFIX) + "([0-9]{1,4}(?:\\.[0-9]{1,4}){1,3})" + Pattern.quote(ASSET_SUFFIX) + "$");
    static final Pattern DIGEST = Pattern.compile("^sha256:[a-f0-9]{64}$");

    private Updates() {}

    static final class Release {
        final String version;
        final String digest;
        final String url;
        final String notes;
        final String tag;
        final long size;

        Release(String version, String digest, String url, String notes, String tag, long size) {
            this.version = version;
            this.digest = digest;
            this.url = url;
            this.notes = notes;
            this.tag = tag;
            this.size = size;
        }
    }

    interface Progress {
        void onProgress(long done, long total);
    }

    static final class CancelledException extends IOException {
        CancelledException() {
            super("cancelled");
        }
    }

    static final class Control {
        volatile boolean cancelled;
        volatile HttpsURLConnection connection;

        void attach(HttpsURLConnection value) {
            connection = value;
            if (cancelled) value.disconnect();
        }

        void detach(HttpsURLConnection value) {
            if (connection == value) connection = null;
        }

        boolean isCancelled() {
            return cancelled || Thread.currentThread().isInterrupted();
        }

        void cancel() {
            cancelled = true;
            HttpsURLConnection value = connection;
            if (value != null) {
                try {
                    value.disconnect();
                } catch (RuntimeException ignored) {}
            }
        }
    }

    static String currentVersion(Context context) {
        try {
            int id = context.getResources().getIdentifier(
                "ymc_update_version", "string", context.getPackageName());
            if (id != 0) {
                String value = context.getString(id).trim();
                if (VERSION.matcher(value).matches()) return value;
            }
        } catch (RuntimeException ignored) {}
        return "1.0.0";
    }

    static int compare(String left, String right) {
        String[] a = left.split("\\.");
        String[] b = right.split("\\.");
        int count = Math.max(a.length, b.length);
        for (int i = 0; i < count; i++) {
            int x = i < a.length ? Integer.parseInt(a[i]) : 0;
            int y = i < b.length ? Integer.parseInt(b[i]) : 0;
            if (x != y) return x < y ? -1 : 1;
        }
        return 0;
    }

    static Release check(Context context, Control control, boolean fresh) throws Exception {
        JSONArray releases;
        String address = fresh ? API + "&t=" + System.currentTimeMillis() : API;
        try {
            releases = new JSONArray(readText(address, MAX_API, control));
        } catch (IOException failure) {
            throw failure;
        } catch (Exception failure) {
            throw new UpdateException("GitHub вернул некорректный список обновлений", failure);
        }
        return selectRelease(releases, currentVersion(context), control);
    }

    static Release selectRelease(JSONArray releases, String installed, Control control) throws IOException {
        boolean hasAndroid = false;
        Release best = null;
        for (int i = 0; i < releases.length(); i++) {
            checkCancelled(control);
            JSONObject release = releases.optJSONObject(i);
            if (release == null || release.optBoolean("draft", false)
                    || release.optBoolean("prerelease", false)) continue;
            String tag = release.optString("tag_name", "");
            JSONArray assets = release.optJSONArray("assets");
            if (assets == null) continue;
            for (int j = 0; j < assets.length(); j++) {
                JSONObject asset = assets.optJSONObject(j);
                if (asset == null) continue;
                String state = asset.optString("state", "");
                if (!state.isEmpty() && !"uploaded".equals(state)) continue;
                String name = asset.optString("name", "");
                Matcher match = ASSET.matcher(name);
                if (!match.matches()) continue;
                String version = match.group(1);
                String digest = asset.optString("digest", "");
                if (!DIGEST.matcher(digest).matches()) continue;
                long size = asset.optLong("size", -1);
                if (size <= 0 || size > MAX_APK) continue;
                String url = asset.optString("browser_download_url", "");
                if (!url.startsWith("https://github.com/" + REPO + "/releases/download/")) continue;
                hasAndroid = true;
                if (compare(version, installed) <= 0) continue;
                if (best != null && compare(version, best.version) <= 0) continue;
                String notes = androidNotes(release.optString("body", ""));
                if (notes.length() > 12000) notes = notes.substring(0, 12000);
                best = new Release(version, digest.substring(7), url, notes, tag, size);
            }
        }
        if (!hasAndroid) throw new UpdateException("В GitHub Releases пока нет доступных сборок Android.");
        return best;
    }

    // A shared release may include separate change lists for desktop and Android.
    private static String androidNotes(String body) {
        Matcher section = Pattern.compile("(?im)^##[ \t]+Android\\b[^\\r\\n]*$").matcher(body);
        if (!section.find()) return body.trim();
        int start = section.end();
        Matcher next = Pattern.compile("(?m)^#{1,2}[ \t]+").matcher(body);
        return body.substring(start, next.find(start) ? next.start() : body.length()).trim();
    }

    private static String readText(String address, int limit, Control control) throws IOException {
        URL url = new URL(address);
        for (int hop = 0; hop <= 3; hop++) {
            checkCancelled(control);
            requireApi(url);
            HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
            if (control != null) control.attach(connection);
            try {
                configure(connection, "application/vnd.github+json");
                connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
                int code = connection.getResponseCode();
                if (code >= 300 && code < 400 && connection.getHeaderField("Location") != null) {
                    url = new URL(url, connection.getHeaderField("Location"));
                    continue;
                }
                if (code != 200) throw new UpdateException("GitHub ответил кодом " + code);
                if (connection.getContentLengthLong() > limit) {
                    throw new UpdateException("Слишком большой ответ GitHub");
                }
                try (InputStream input = connection.getInputStream();
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] buffer = new byte[16384];
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        checkCancelled(control);
                        if (output.size() + read > limit) {
                            throw new UpdateException("Слишком большой ответ GitHub");
                        }
                        output.write(buffer, 0, read);
                    }
                    return new String(output.toByteArray(), StandardCharsets.UTF_8);
                }
            } catch (IOException failure) {
                if (control != null && control.isCancelled()) throw new CancelledException();
                throw failure;
            } finally {
                if (control != null) control.detach(connection);
                connection.disconnect();
            }
        }
        throw new UpdateException("Слишком много перенаправлений GitHub");
    }

    private static void configure(HttpsURLConnection connection, String accept) {
        connection.setConnectTimeout(12000);
        connection.setReadTimeout(30000);
        connection.setInstanceFollowRedirects(false);
        connection.setUseCaches(false);
        connection.setRequestProperty("User-Agent", "YMusic-Customizer-Android");
        connection.setRequestProperty("Accept", accept);
    }

    private static void requireApi(URL url) throws IOException {
        if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null
                || (url.getPort() != -1 && url.getPort() != 443)
                || !"api.github.com".equals(url.getHost())
                || !url.getPath().startsWith("/repos/" + REPO + "/releases")) {
            throw new UpdateException("Недопустимый адрес GitHub API");
        }
    }

    private static void requireDownload(URL url, boolean initial) throws IOException {
        if (!"https".equals(url.getProtocol()) || url.getUserInfo() != null
                || (url.getPort() != -1 && url.getPort() != 443)) {
            throw new UpdateException("Недопустимый адрес файла обновления");
        }
        String host = url.getHost();
        boolean repository = "github.com".equals(host)
                && url.getPath().startsWith("/" + REPO + "/releases/download/");
        if (initial) {
            if (!repository) throw new UpdateException("Недопустимая ссылка на обновление");
            return;
        }
        boolean cdn = "release-assets.githubusercontent.com".equals(host)
                || "objects.githubusercontent.com".equals(host)
                || "github-releases.githubusercontent.com".equals(host);
        if (!repository && !cdn) throw new UpdateException("Недопустимый адрес перенаправления");
    }

    private static void checkCancelled(Control control) throws CancelledException {
        if (control != null && control.isCancelled()) throw new CancelledException();
    }

    static File download(Context context, Release release, Control control, Progress progress) throws Exception {
        URL url = new URL(release.url);
        File directory = UpdateProvider.directory(context);
        if (!directory.isDirectory() && !directory.mkdirs()) {
            throw new UpdateException("Нет доступа к кэшу приложения");
        }
        File temporary = new File(directory, "download.tmp");
        File target = UpdateProvider.file(context);
        if (temporary.exists()) temporary.delete();
        boolean saved = false;
        try {
            for (int hop = 0; hop <= 4; hop++) {
                checkCancelled(control);
                requireDownload(url, hop == 0);
                HttpsURLConnection connection = (HttpsURLConnection) url.openConnection();
                if (control != null) control.attach(connection);
                try {
                    configure(connection, "application/octet-stream");
                    int code = connection.getResponseCode();
                    if (code >= 300 && code < 400) {
                        String location = connection.getHeaderField("Location");
                        if (location == null) throw new UpdateException("Перенаправление без адреса");
                        url = new URL(url, location);
                        continue;
                    }
                    if (code != 200) throw new UpdateException("GitHub ответил кодом " + code);
                    long length = connection.getContentLengthLong();
                    if (length > MAX_APK) throw new UpdateException("Файл обновления слишком большой");
                    long total = release.size > 0 ? release.size : length > 0 ? length : -1;
                    MessageDigest sha = MessageDigest.getInstance("SHA-256");
                    long done = 0;
                    long lastReport = 0;
                    try (InputStream input = connection.getInputStream();
                         BufferedOutputStream output = new BufferedOutputStream(
                             new FileOutputStream(temporary), 65536)) {
                        byte[] buffer = new byte[32768];
                        int read;
                        while ((read = input.read(buffer)) != -1) {
                            checkCancelled(control);
                            done += read;
                            if (done > MAX_APK || (release.size > 0 && done > release.size)) {
                                throw new UpdateException("Файл обновления больше ожидаемого");
                            }
                            sha.update(buffer, 0, read);
                            output.write(buffer, 0, read);
                            long now = SystemClock.elapsedRealtime();
                            if (progress != null && (now - lastReport >= 120 || done == total)) {
                                lastReport = now;
                                progress.onProgress(done, total);
                            }
                        }
                        output.flush();
                    }
                    if (release.size > 0 && done != release.size) {
                        throw new UpdateException("Размер загруженного файла не совпадает");
                    }
                    String hash = hex(sha.digest());
                    if (!hash.equals(release.digest)) {
                        throw new UpdateException("Контрольная сумма APK не совпадает");
                    }
                    checkCancelled(control);
                    verifyApk(context, temporary);
                    checkCancelled(control);
                    if (target.exists() && !target.delete()) {
                        throw new UpdateException("Не удалось заменить старый APK");
                    }
                    if (!temporary.renameTo(target)) {
                        throw new UpdateException("Не удалось сохранить APK");
                    }
                    saved = true;
                    writeVersion(directory, release.version);
                    return target;
                } catch (IOException failure) {
                    if (control != null && control.isCancelled()) throw new CancelledException();
                    throw failure;
                } finally {
                    if (control != null) control.detach(connection);
                    connection.disconnect();
                }
            }
            throw new UpdateException("Слишком много перенаправлений");
        } catch (IOException failure) {
            if (control != null && control.isCancelled()) throw new CancelledException();
            throw failure;
        } finally {
            if (!saved && temporary.exists()) temporary.delete();
        }
    }

    private static void writeVersion(File directory, String version) {
        try (FileOutputStream output = new FileOutputStream(new File(directory, "update.version"))) {
            output.write(version.getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) {}
    }

    private static void verifyApk(Context context, File apk) throws IOException {
        PackageManager manager = context.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28
            ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo installed;
        try {
            installed = manager.getPackageInfo(context.getPackageName(), flags);
        } catch (PackageManager.NameNotFoundException failure) {
            throw new UpdateException("Не удалось определить установленное приложение");
        }
        PackageInfo candidate = manager.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (candidate == null) throw new UpdateException("Скачанный файл не является APK");
        if (!context.getPackageName().equals(candidate.packageName)) {
            throw new UpdateException("APK относится к другому приложению");
        }
        if (longVersion(candidate) < longVersion(installed)) {
            throw new UpdateException("Версия APK ниже установленной");
        }
        Set<String> actual = signers(candidate);
        Set<String> expected = signers(installed);
        if (actual.isEmpty() || !actual.equals(expected)) {
            throw new UpdateException("Подпись APK не совпадает с установленной");
        }
    }

    @SuppressWarnings("deprecation")
    private static long longVersion(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signers(PackageInfo info) throws IOException {
        List<Signature> signatures = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 28 && info.signingInfo != null) {
            SigningInfo signing = info.signingInfo;
            Signature[] current = signing.getApkContentsSigners();
            if (current != null) {
                for (Signature signature : current) signatures.add(signature);
            }
        }
        if (signatures.isEmpty() && info.signatures != null) {
            for (Signature signature : info.signatures) signatures.add(signature);
        }
        Set<String> result = new TreeSet<>();
        MessageDigest sha;
        try {
            sha = MessageDigest.getInstance("SHA-256");
        } catch (Exception failure) {
            throw new UpdateException("SHA-256 недоступен");
        }
        for (Signature signature : signatures) {
            if (signature == null) continue;
            result.add(hex(sha.digest(signature.toByteArray())));
        }
        return result;
    }

    private static String hex(byte[] data) {
        StringBuilder result = new StringBuilder(data.length * 2);
        for (byte value : data) {
            int number = value & 255;
            if (number < 16) result.append('0');
            result.append(Integer.toHexString(number));
        }
        return result.toString();
    }

    private static final class UpdateException extends IOException {
        UpdateException(String message) { super(message); }
        UpdateException(String message, Throwable cause) { super(message, cause); }
    }

    static String describe(Throwable failure) {
        if (failure instanceof UnknownHostException || failure instanceof ConnectException
                || failure instanceof SocketTimeoutException) {
            return "Нет подключения к GitHub. Проверьте интернет и повторите попытку.";
        }
        if (failure instanceof java.net.MalformedURLException) {
            return "Ссылка на APK повреждена. Проверьте обновления ещё раз.";
        }
        if (failure instanceof javax.net.ssl.SSLException) {
            return "Не удалось установить защищённое соединение с GitHub.";
        }
        if (failure instanceof java.io.EOFException) {
            return "Загрузка прервалась. Попробуйте скачать обновление ещё раз.";
        }
        if (failure instanceof UpdateException) return failure.getMessage();
        return "Не удалось выполнить запрос к GitHub. Повторите попытку позже.";
    }

    /** Turn GitHub's lightweight Markdown into readable plain text for TextView. */
    static String formatNotes(String source) {
        if (source == null) return "";
        String[] lines = source.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
        StringBuilder out = new StringBuilder(source.length());
        int blank = 0;
        for (String raw : lines) {
            String line = raw.trim();
            if ("---".equals(line) || "***".equals(line) || "___".equals(line)) {
                line = "";
            }
            if (line.startsWith("### ")) line = line.substring(4).trim();
            else if (line.startsWith("## ")) line = line.substring(3).trim();
            else if (line.startsWith("# ")) line = line.substring(2).trim();
            else if (line.startsWith("- ")) line = "• " + line.substring(2).trim();
            else if (line.startsWith("* ")) line = "• " + line.substring(2).trim();
            line = line.replace("**", "").replace("__", "").replace("`", "");
            line = line.replaceAll("\\[([^\\]]+)\\]\\([^)]*\\)", "$1");
            if (line.isEmpty()) {
                blank++;
                if (blank <= 1 && out.length() > 0) out.append('\n');
                continue;
            }
            blank = 0;
            out.append(line).append('\n');
        }
        String result = out.toString().trim();
        return result.length() > 12000 ? result.substring(0, 12000) : result;
    }
}
