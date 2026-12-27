package io.aife.shlagemon;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Pont entre le jeu et {@link OtaStore} : voir {@code src/utils/ota.ts}. */
@CapacitorPlugin(name = "Ota")
public class OtaPlugin extends Plugin {

    /** Un seul téléchargement à la fois. */
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private OtaStore store() {
        return ((MainActivity) getActivity()).otaStore();
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject result = new JSObject();
        result.put("apk", MainActivity.versionCode(getContext()));
        result.put("next", store().next());
        call.resolve(result);
    }

    /** {@code {version, files: [[chemin, sha256, url], …]}} → {@code {ready}}. */
    @PluginMethod
    public void download(PluginCall call) {
        String version = call.getString("version");
        JSArray files = call.getArray("files");
        if (version == null || files == null) {
            call.reject("version et files sont requis");
            return;
        }
        executor.execute(() -> {
            try {
                JSObject result = new JSObject();
                if (store().isBad(version)) {
                    result.put("ready", false);
                    call.resolve(result);
                    return;
                }
                List<OtaStore.Entry> entries = new ArrayList<>();
                for (int i = 0; i < files.length(); i++) {
                    org.json.JSONArray file = files.getJSONArray(i);
                    entries.add(new OtaStore.Entry(file.getString(0), file.getString(1), file.getString(2)));
                }
                store().install(version, entries, builtinHashes(), OtaPlugin::open, (done, total) -> {
                    JSObject progress = new JSObject();
                    progress.put("done", done);
                    progress.put("total", total);
                    notifyListeners("progress", progress);
                });
                result.put("ready", version.equals(store().next()));
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Mise à jour impossible : " + e.getMessage(), e);
            }
        });
    }

    /** Redémarre la page sur la version téléchargée. */
    @PluginMethod
    public void apply(PluginCall call) {
        store().activate();
        call.resolve();
        getBridge().reload();
    }

    @PluginMethod
    public void ready(PluginCall call) {
        store().confirm();
        call.resolve();
    }

    private static InputStream open(String url) throws IOException {
        if (!url.startsWith("https://")) {
            throw new IOException("Adresse refusée : " + url);
        }
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(20_000);
        connection.setReadTimeout(30_000);
        if (connection.getResponseCode() != 200) {
            throw new IOException("HTTP " + connection.getResponseCode() + " pour " + url);
        }
        return connection.getInputStream();
    }

    /** Empreintes des fichiers de l'APK, écrites par {@code scripts/apk/build.mjs}. */
    private Map<String, String> builtinHashes() throws IOException, JSONException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = getContext().getAssets().open("public/ota-builtin.json")) {
            byte[] buffer = new byte[64 * 1024];
            for (int read = in.read(buffer); read != -1; read = in.read(buffer)) {
                out.write(buffer, 0, read);
            }
        }
        JSONObject json = new JSONObject(out.toString("UTF-8"));
        Map<String, String> hashes = new HashMap<>();
        for (Iterator<String> keys = json.keys(); keys.hasNext(); ) {
            String key = keys.next();
            hashes.put(key, json.getString(key));
        }
        return hashes;
    }
}
