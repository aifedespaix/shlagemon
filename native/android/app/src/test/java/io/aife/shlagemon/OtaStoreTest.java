package io.aife.shlagemon;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class OtaStoreTest {

    @Rule
    public TemporaryFolder folder = new TemporaryFolder();

    private final Map<String, String> server = new HashMap<>();
    private final Map<String, String> builtin = new HashMap<>();
    private final List<String> fetched = new ArrayList<>();
    private File root;

    @Before
    public void setUp() throws IOException {
        root = folder.newFolder("ota");
        builtin.put("index.html", hash("v1"));
        builtin.put("img/a.webp", hash("image"));
    }

    private String hash(String content) throws IOException {
        File file = folder.newFile();
        Files.write(file.toPath(), content.getBytes(StandardCharsets.UTF_8));
        return OtaStore.sha256(file);
    }

    private OtaStore.Entry entry(String path, String content) throws IOException {
        server.put("https://site/" + path, content);
        return new OtaStore.Entry(path, hash(content), "https://site/" + path);
    }

    private InputStream fetch(String url) throws IOException {
        fetched.add(url);
        if (!server.containsKey(url)) {
            throw new IOException("404");
        }
        return new ByteArrayInputStream(server.get(url).getBytes(StandardCharsets.UTF_8));
    }

    private void install(OtaStore store, String version, OtaStore.Entry... entries) throws IOException {
        store.install(version, java.util.Arrays.asList(entries), builtin, this::fetch, (done, total) -> {});
    }

    private OtaStore launch() {
        OtaStore store = new OtaStore(root);
        store.startup("5");
        return store;
    }

    @Test
    public void downloadsOnlyChangedFilesAndAppliesThemAtNextLaunch() throws IOException {
        OtaStore store = launch();
        install(store, "2", entry("index.html", "v2"), entry("img/a.webp", "image"));
        assertEquals(1, fetched.size());
        assertNull(store.resolve("/index.html"));
        store = launch();
        assertNotNull(store.resolve("/index.html"));
        assertNull(store.resolve("/img/a.webp"));
    }

    @Test
    public void rollsBackAVersionThatNeverStarts() throws IOException {
        install(launch(), "2", entry("index.html", "v2"));
        launch();
        launch();
        OtaStore store = launch();
        assertNull(store.current());
        assertTrue(store.isBad("2"));
    }

    @Test
    public void keepsAConfirmedVersionAndReusesItsFiles() throws IOException {
        install(launch(), "2", entry("index.html", "v2"));
        launch().confirm();
        OtaStore store = launch();
        launch();
        store = launch();
        assertEquals("2", store.current());
        fetched.clear();
        install(store, "3", entry("index.html", "v2"));
        assertTrue(fetched.isEmpty());
        assertTrue(store.activate());
        store.confirm();
        assertEquals(1, root.listFiles(File::isDirectory).length);
    }

    @Test
    public void aNewApkDropsTheDownloads() throws IOException {
        install(launch(), "2", entry("index.html", "v2"));
        OtaStore store = new OtaStore(root);
        store.startup("6");
        assertNull(store.current());
        assertNull(store.next());
    }

    @Test
    public void refusesCorruptedFilesAndPathsOutsideTheFolder() throws IOException {
        OtaStore store = launch();
        OtaStore.Entry broken = entry("index.html", "v2");
        server.put(broken.url, "autre chose");
        assertThrows(IOException.class, () -> install(store, "2", broken));
        assertNull(store.next());
        OtaStore.Entry outside = entry("../x", "v2");
        assertThrows(IOException.class, () -> install(store, "3", outside));
    }
}
