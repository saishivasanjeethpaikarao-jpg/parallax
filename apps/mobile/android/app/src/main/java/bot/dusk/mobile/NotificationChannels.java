package bot.dusk.mobile;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

public final class NotificationChannels {

    public static final String MESSAGES = "messages";
    /** the running-as-a-cloud service: quiet, and always there while it runs */
    public static final String CLOUD = "cloud";

    private NotificationChannels() {}

    public static void ensure(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        manager.createNotificationChannel(
            new NotificationChannel(MESSAGES, context.getString(R.string.notification_channel_messages), NotificationManager.IMPORTANCE_HIGH)
        );
        manager.createNotificationChannel(
            new NotificationChannel(CLOUD, context.getString(R.string.notification_channel_cloud), NotificationManager.IMPORTANCE_LOW)
        );
    }
}
