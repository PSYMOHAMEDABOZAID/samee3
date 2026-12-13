package app.samee3.quran;

import android.app.ActivityManager;
import android.content.Context;
import android.webkit.WebSettings;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Decides whether this device should open the local reader instead of the website.
 * TV boxes with 1 GB of RAM and an old WebView cannot render the React app comfortably,
 * so they start on the bundled mushaf and only open the site when the user asks for it.
 */
final class LiteMode {
    private LiteMode() {}

    static final long TWO_GB = 2L * 1024 * 1024 * 1024;
    /** The website's CSS uses dvh (Chrome 108); older engines render it broken. */
    static final int MIN_WEBVIEW = 108;

    static long totalRam(Context context) {
        try {
            ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (manager == null) return Long.MAX_VALUE;
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(info);
            return info.totalMem;
        } catch (Exception ignored) {
            return Long.MAX_VALUE;
        }
    }

    static int webViewMajor(Context context) {
        try {
            String agent = WebSettings.getDefaultUserAgent(context);
            if (agent == null) return 0;
            Matcher chrome = Pattern.compile("Chrome/(\\d+)").matcher(agent);
            if (chrome.find()) return Integer.parseInt(chrome.group(1));
            Matcher legacy = Pattern.compile("Version/(\\d+)").matcher(agent);
            if (legacy.find()) return Integer.parseInt(legacy.group(1));
        } catch (Exception ignored) {}
        return 0;
    }

    /** True only in the build made for weak devices (gradle -Psamee3Lite=true). Cheap: one resource read. */
    static boolean forced(Context context) {
        try {
            return context.getResources().getBoolean(R.bool.samee3_lite_build);
        } catch (Exception ignored) {
            return false;
        }
    }

    static boolean lite(Context context) {
        if (forced(context)) return true;
        return totalRam(context) < TWO_GB || webViewMajor(context) < MIN_WEBVIEW;
    }
}
