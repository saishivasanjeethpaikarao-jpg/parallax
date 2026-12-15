package bot.dusk.mobile;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.content.pm.ServiceInfo;
import android.os.PowerManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * This phone as the person's own cloud: a foreground service that answers the desktop's three checks and nothing else.
 *
 * Plain on purpose. One socket, one request at a time, three routes, and every failure answered with a line rather than a
 * stack trace. It talks to nobody: nothing leaves the phone except the reply to a request that came in. The key is made
 * here, shown once by the screen that started it, compared in constant time, and never written anywhere.
 *
 * The notification stays for as long as the service runs, because Android requires one for a foreground service and
 * because a person should be able to see, from the phone's own shade, that this phone is somebody's cloud.
 */
public class ParallaxCloudService extends Service {

    public static final String ACTION_START = "bot.dusk.mobile.cloud.START";
    public static final String ACTION_STOP = "bot.dusk.mobile.cloud.STOP";
    public static final String EXTRA_NAME = "name";
    public static final String EXTRA_BOTS = "bots";
    public static final String CHANNEL = "cloud";
    private static final int NOTIFICATION_ID = 4711;

    /** What the screen reads: the address and the name, never the key. */
    public static final class State {
        public static volatile boolean running = false;
        public static volatile String address = "";
        public static volatile String name = "";
        private State() {}
    }

    /** What the plugin hands back once, to the screen that started it. */
    public static volatile String key = "";

    private ServerSocket socket;
    private Thread worker;
    private final Map<String, Boolean> sessions = new ConcurrentHashMap<>();

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopEverything();
            return START_NOT_STICKY;
        }
        if (State.running) return START_STICKY;
        String name = intent == null ? null : intent.getStringExtra(EXTRA_NAME);
        String bots = intent == null ? null : intent.getStringExtra(EXTRA_BOTS);
        startInForeground(name == null || name.trim().isEmpty() ? "this phone" : name.trim(), bots == null ? "[]" : bots);
        return START_STICKY;
    }

    private void startInForeground(String name, String botsJson) {
        State.name = name;
        key = newKey();
        try {
            socket = new ServerSocket(0);
        } catch (IOException error) {
            State.running = false;
            key = "";
            stopSelf();
            return;
        }
        State.address = "http://" + localAddress() + ":" + socket.getLocalPort();
        State.running = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification(State.address), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIFICATION_ID, notification(State.address));
        }
        worker = new Thread(() -> serve(socket, botsJson), "parallax-cloud");
        worker.setDaemon(true);
        worker.start();
    }

    private void stopEverything() {
        State.running = false;
        State.address = "";
        State.name = "";
        key = "";
        sessions.clear();
        try {
            if (socket != null) socket.close();
        } catch (IOException ignored) {
            // closing a socket that is already gone is the same as stopping
        }
        socket = null;
        if (worker != null) worker.interrupt();
        worker = null;
        stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        stopEverything();
        super.onDestroy();
    }

    private Notification notification(String address) {
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent tap = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setContentTitle("Parallax is your cloud")
            .setContentText(address)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(tap)
            .build();
    }

    /** The phone's address on the network the desktop is on, or the loopback address when it has none. */
    private String localAddress() {
        try {
            for (NetworkInterface card : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!card.isUp() || card.isLoopback()) continue;
                for (InetAddress address : Collections.list(card.getInetAddresses())) {
                    if (address instanceof Inet4Address && address.isSiteLocalAddress()) return address.getHostAddress();
                }
            }
        } catch (Exception ignored) {
            // no interfaces to read: loopback is still an address, and the screen says what it is
        }
        return "127.0.0.1";
    }

    private void serve(ServerSocket server, String botsJson) {
        while (State.running && !server.isClosed()) {
            try (Socket client = server.accept()) {
                handle(client, botsJson);
            } catch (IOException stopped) {
                // the socket closed under us: that is a stop, not an error
            }
        }
    }

    private void handle(Socket client, String botsJson) throws IOException {
        client.setSoTimeout(5_000);
        BufferedReader reader = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8));
        String request = reader.readLine();
        if (request == null) return;
        String[] parts = request.split(" ");
        String method = parts.length > 0 ? parts[0] : "";
        String path = parts.length > 1 ? parts[1] : "";
        Map<String, String> headers = new LinkedHashMap<>();
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
            int colon = line.indexOf(':');
            if (colon > 0) headers.put(line.substring(0, colon).trim().toLowerCase(), line.substring(colon + 1).trim());
        }
        int length = 0;
        try {
            length = Integer.parseInt(headers.getOrDefault("content-length", "0"));
        } catch (NumberFormatException ignored) {
            length = 0;
        }
        StringBuilder body = new StringBuilder();
        for (int read = 0; read < length; read++) {
            int next = reader.read();
            if (next < 0) break;
            body.append((char) next);
        }
        OutputStream out = client.getOutputStream();
        if ("GET".equals(method) && "/parallax/hello".equals(path)) {
            JSONObject hello = new JSONObject();
            try {
                hello.put("name", State.name);
                hello.put("bots", new JSONArray(botsJson).length());
                hello.put("awake", true);
            } catch (Exception ignored) {
                // a malformed bot list is no reason to refuse a hello
            }
            write(out, 200, hello.toString());
            return;
        }
        if ("POST".equals(method) && "/parallax/connect".equals(path)) {
            String offered = "";
            try {
                offered = new JSONObject(body.toString()).optString("key", "");
            } catch (Exception ignored) {
                offered = "";
            }
            if (!sameKey(offered)) {
                write(out, 401, "{\"error\":\"that key is not this machine's\"}");
                return;
            }
            String token = newKey();
            sessions.put(token, true);
            write(out, 200, "{\"token\":\"" + token + "\"}");
            return;
        }
        if ("GET".equals(method) && "/parallax/bots".equals(path)) {
            String bearer = headers.getOrDefault("authorization", "");
            String token = bearer.startsWith("Bearer ") ? bearer.substring(7).trim() : "";
            if (token.isEmpty() || !sessions.containsKey(token)) {
                write(out, 401, "{\"error\":\"a session token is needed here\"}");
                return;
            }
            write(out, 200, "{\"bots\":" + botsJson + "}");
            return;
        }
        write(out, 404, "{\"error\":\"no such route\"}");
    }

    private void write(OutputStream out, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 " + status + " " + (status == 200 ? "OK" : "Error") + "\r\n"
            + "content-type: application/json; charset=utf-8\r\n"
            + "cache-control: no-store\r\n"
            + "content-length: " + bytes.length + "\r\n"
            + "connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
    }

    /** A key nobody can guess: 24 random bytes, written as one line of text a person can type. */
    private static String newKey() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** The same comparison the desktop's service makes: the digest of both, compared without an early exit. */
    private boolean sameKey(String offered) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] expected = digest.digest(key.getBytes(StandardCharsets.UTF_8));
            byte[] actual = digest.digest(offered.getBytes(StandardCharsets.UTF_8));
            return key.length() > 0 && MessageDigest.isEqual(expected, actual);
        } catch (Exception error) {
            return false;
        }
    }

    /** Whether Android is already letting this app run without pausing it. */
    public static boolean batteryExempt(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager power = context.getSystemService(PowerManager.class);
        return power != null && power.isIgnoringBatteryOptimizations(context.getPackageName());
    }
}
