package app.samee3.quran;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Compatibility layer so the app can run below API 26. Every branch keeps the API 26+ path
 * identical; the legacy path only runs on older devices.
 */
final class Compat {
    private Compat() {}

    static <T> T sys(Context context, Class<T> type, String name) {
        if (Build.VERSION.SDK_INT >= 23) return context.getSystemService(type);
        return type.cast(context.getSystemService(name));
    }

    static ComponentName startForegroundService(Context context, Intent intent) {
        if (Build.VERSION.SDK_INT >= 26) return context.startForegroundService(intent);
        return context.startService(intent);
    }

    static void ensureChannel(Context context, String id, String name, String description) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_LOW);
        if (description != null) channel.setDescription(description);
        manager.createNotificationChannel(channel);
    }

    static void ensureQuietChannel(Context context, String id, String name) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_LOW);
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
    }


    static int requestFocus(android.media.AudioManager manager, android.media.AudioFocusRequest request, int legacyStream, android.media.AudioManager.OnAudioFocusChangeListener listener) {
        if (Build.VERSION.SDK_INT >= 26) return manager.requestAudioFocus(request);
        return manager.requestAudioFocus(listener, legacyStream, android.media.AudioManager.AUDIOFOCUS_GAIN);
    }

    static void abandonFocus(android.media.AudioManager manager, android.media.AudioFocusRequest request, android.media.AudioManager.OnAudioFocusChangeListener listener) {
        if (Build.VERSION.SDK_INT >= 26) { if (request != null) manager.abandonAudioFocusRequest(request); }
        else if (listener != null) manager.abandonAudioFocus(listener);
    }


    /** PendingIntent immutability flag (API 23+); the flag did not exist before that. */
    static final int IMMUTABLE = Build.VERSION.SDK_INT >= 23 ? android.app.PendingIntent.FLAG_IMMUTABLE : 0;

    static void stopForeground(android.app.Service service, boolean remove) {
        if (Build.VERSION.SDK_INT >= 24) service.stopForeground(remove ? android.app.Service.STOP_FOREGROUND_REMOVE : android.app.Service.STOP_FOREGROUND_DETACH);
        else service.stopForeground(remove);
    }

    /** Named channel on API 26+, low-priority legacy notification below it. */
    static Notification.Builder builder(Context context, String channel) {
        if (Build.VERSION.SDK_INT >= 26) return new Notification.Builder(context, channel);
        Notification.Builder builder = new Notification.Builder(context);
        builder.setPriority(Notification.PRIORITY_LOW);
        return builder;
    }
}
