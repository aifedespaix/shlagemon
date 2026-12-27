package io.aife.shlagemon;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.ProcessedRoute;
import java.io.File;

public class MainActivity extends BridgeActivity {

    private OtaStore otaStore;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        otaStore = new OtaStore(new File(getFilesDir(), "ota"));
        otaStore.startup(String.valueOf(versionCode(this)));
        registerPlugin(OtaPlugin.class);
        // Chaque fichier vient de la mise à jour téléchargée s'il y est, sinon de l'APK.
        // `path` commence par « / » dans les deux appels de Capacitor (page d'accueil et fichiers).
        bridgeBuilder.setRouteProcessor((basePath, path) -> {
            ProcessedRoute route = new ProcessedRoute();
            boolean proxied = path.startsWith("/_capacitor");
            File update = proxied ? null : otaStore.resolve(path);
            if (update != null) {
                route.setPath(update.getAbsolutePath());
                route.setAsset(false);
            } else {
                route.setPath(proxied ? path : "public" + path);
                route.setAsset(true);
                route.setIgnoreAssetPath(true);
            }
            return route;
        });
        super.onCreate(savedInstanceState);
    }

    OtaStore otaStore() {
        return otaStore;
    }

    static long versionCode(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return android.os.Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }
}
