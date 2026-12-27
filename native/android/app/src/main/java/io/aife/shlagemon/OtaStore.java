package io.aife.shlagemon;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.Properties;

/**
 * Mises à jour du contenu sans réinstaller l'APK. Seuls les fichiers qui diffèrent de ceux de l'APK
 * sont stockés, dans {@code root/<version>/} ; tous les autres continuent d'être lus dans l'APK.
 *
 * <p>Une version téléchargée ({@code next}) devient active au lancement suivant ou sur demande. Si la
 * page ne confirme pas qu'elle a démarré au bout de {@link #MAX_ATTEMPTS} lancements, on revient à
 * la version de l'APK et cette version n'est plus reprise.
 *
 * <p>Classe sans dépendance Android, pour être testée seule.
 */
class OtaStore {

    /** Une entrée de la liste publiée par le site. */
    static final class Entry {

        final String path;
        final String sha256;
        final String url;

        Entry(String path, String sha256, String url) {
            this.path = path;
            this.sha256 = sha256;
            this.url = url;
        }
    }

    interface Fetcher {
        InputStream open(String url) throws IOException;
    }

    interface Progress {
        void report(int done, int total);
    }

    static final int MAX_ATTEMPTS = 2;

    private final File root;
    private final File stateFile;
    private final Properties state = new Properties();

    OtaStore(File root) {
        this.root = root;
        this.stateFile = new File(root, "state.properties");
        if (stateFile.isFile()) {
            try (InputStream in = new FileInputStream(stateFile)) {
                state.load(in);
            } catch (IOException ignored) {
                // État illisible : on repart de la version de l'APK.
            }
        }
    }

    /** À appeler à chaque lancement, avant le chargement de la page. */
    synchronized void startup(String apkVersion) {
        if (!apkVersion.equals(state.getProperty("apk"))) {
            // Nouvelle APK : elle est plus récente que tout ce qui avait été téléchargé.
            deleteRecursively(root);
            state.clear();
            state.setProperty("apk", apkVersion);
        } else if (state.getProperty("attempts") != null) {
            int attempts = Integer.parseInt(state.getProperty("attempts"));
            if (attempts >= MAX_ATTEMPTS) {
                state.setProperty("bad", state.getProperty("current", ""));
                state.remove("current");
                state.remove("attempts");
            } else {
                state.setProperty("attempts", String.valueOf(attempts + 1));
            }
        }
        activate();
        save();
    }

    /** Passe à la version téléchargée, s'il y en a une. */
    synchronized boolean activate() {
        String next = state.getProperty("next");
        if (next == null) {
            return false;
        }
        state.remove("next");
        state.setProperty("current", next);
        state.setProperty("attempts", "1");
        save();
        return true;
    }

    /** La page a démarré : la version active est bonne, les autres sont effacées. */
    synchronized void confirm() {
        state.remove("attempts");
        save();
        File[] folders = root.listFiles(File::isDirectory);
        if (folders == null) {
            return;
        }
        for (File folder : folders) {
            String name = folder.getName();
            if (!name.equals(current()) && !name.equals(next()) && !name.endsWith(".tmp")) {
                deleteRecursively(folder);
            }
        }
    }

    synchronized String current() {
        return state.getProperty("current");
    }

    synchronized String next() {
        return state.getProperty("next");
    }

    synchronized boolean isBad(String version) {
        return version.equals(state.getProperty("bad"));
    }

    /** Fichier de remplacement pour une requête ({@code /assets/x.js}), ou {@code null}. */
    File resolve(String requestPath) {
        String version = current();
        if (version == null || !isSafe(requestPath.replaceFirst("^/", ""))) {
            return null;
        }
        File file = new File(new File(root, version), requestPath);
        return file.isFile() ? file : null;
    }

    /**
     * Télécharge les fichiers d'une version qui diffèrent de l'APK, puis la met en attente. Rien
     * n'est activé tant que tous les fichiers ne sont pas là et vérifiés.
     *
     * @param builtin empreinte de chaque fichier de l'APK, par chemin
     */
    void install(String version, List<Entry> entries, java.util.Map<String, String> builtin, Fetcher fetcher, Progress progress)
        throws IOException {
        if (!version.matches("[0-9A-Za-z_-]+") || entries.isEmpty()) {
            throw new IOException("Version invalide : " + version);
        }
        if (version.equals(current()) || version.equals(next())) {
            return;
        }
        List<Entry> changed = new java.util.ArrayList<>();
        for (Entry entry : entries) {
            if (!isSafe(entry.path)) {
                throw new IOException("Chemin refusé : " + entry.path);
            }
            if (!entry.sha256.equals(builtin.get(entry.path))) {
                changed.add(entry);
            }
        }
        File tmp = new File(root, version + ".tmp");
        File target = new File(root, version);
        deleteRecursively(tmp);
        String previous = current();
        int done = 0;
        progress.report(done, changed.size());
        for (Entry entry : changed) {
            File file = new File(tmp, entry.path);
            File parent = file.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                throw new IOException("Dossier impossible à créer : " + parent);
            }
            File already = previous == null ? null : new File(new File(root, previous), entry.path);
            if (already != null && already.isFile() && entry.sha256.equals(sha256(already))) {
                try (InputStream in = new FileInputStream(already); OutputStream out = new FileOutputStream(file)) {
                    copy(in, out);
                }
            } else {
                try (InputStream in = fetcher.open(entry.url); OutputStream out = new FileOutputStream(file)) {
                    copy(in, out);
                }
                if (!entry.sha256.equals(sha256(file))) {
                    throw new IOException("Fichier corrompu : " + entry.path);
                }
            }
            progress.report(++done, changed.size());
        }
        if (!tmp.isDirectory() && !tmp.mkdirs()) {
            throw new IOException("Dossier impossible à créer : " + tmp);
        }
        deleteRecursively(target);
        if (!tmp.renameTo(target)) {
            throw new IOException("Installation impossible : " + target);
        }
        synchronized (this) {
            state.setProperty("next", version);
            save();
        }
    }

    private static boolean isSafe(String path) {
        if (path.isEmpty() || path.startsWith("/") || path.contains("\\")) {
            return false;
        }
        for (String segment : path.split("/")) {
            if (segment.isEmpty() || segment.equals(".") || segment.equals("..")) {
                return false;
            }
        }
        return true;
    }

    private void save() {
        if (!root.isDirectory() && !root.mkdirs()) {
            return;
        }
        try (OutputStream out = new FileOutputStream(stateFile)) {
            state.store(out, null);
        } catch (IOException ignored) {
            // Au pire la mise à jour sera retéléchargée.
        }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        for (int read = in.read(buffer); read != -1; read = in.read(buffer)) {
            out.write(buffer, 0, read);
        }
    }

    static String sha256(File file) throws IOException {
        MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            for (int read = in.read(buffer); read != -1; read = in.read(buffer)) {
                digest.update(buffer, 0, read);
            }
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) {
            hex.append(String.format("%02x", b));
        }
        return hex.toString();
    }

    private static void deleteRecursively(File file) {
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) {
                deleteRecursively(child);
            }
        }
        file.delete();
    }
}
