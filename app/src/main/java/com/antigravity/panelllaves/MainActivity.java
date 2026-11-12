package com.antigravity.panelllaves;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class MainActivity extends AppCompatActivity {

    private static final int REQUEST_CODE_UNKNOWN_SOURCES = 1001;
    private static final int REQUEST_CODE_PICK_APK = 1002;
    public static final int REQUEST_CODE_PICK_BACKUP = 1003;
    public static final int REQUEST_CODE_FILE_CHOOSER = 1004;

    private WebView webView;
    private boolean kioskEnabled = true;
    private File pendingApkFile = null;
    private ValueCallback<Uri[]> uploadMessage;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Kiosk wake lock and fullscreen by default
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN);

        setContentView(R.layout.activity_main);

        getWindow().getDecorView().setOnSystemUiVisibilityChangeListener(visibility -> {
            if ((visibility & View.SYSTEM_UI_FLAG_FULLSCREEN) == 0 && kioskEnabled) {
                applyKioskMode();
            }
        });

        // Initialize database without deleting or wiping any existing user data
        try {
            DatabaseHelper dbHelper = new DatabaseHelper(this);
            dbHelper.getWritableDatabase();
        } catch (Exception ignored) {}

        webView = findViewById(R.id.webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        // Hardware acceleration enabled
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        // Bridge interface
        webView.addJavascriptInterface(new WebAppInterface(this), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return false;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage consoleMessage) {
                android.util.Log.d("PanelLlavesJS", consoleMessage.message() + " [" +
                        consoleMessage.sourceId() + ":" + consoleMessage.lineNumber() + "]");
                return true;
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (uploadMessage != null) {
                    uploadMessage.onReceiveValue(null);
                    uploadMessage = null;
                }
                uploadMessage = filePathCallback;
                try {
                    Intent intent = fileChooserParams.createIntent();
                    startActivityForResult(intent, REQUEST_CODE_FILE_CHOOSER);
                    return true;
                } catch (Exception e) {
                    uploadMessage = null;
                    return false;
                }
            }
        });

        // Load asset
        webView.loadUrl("file:///android_asset/www/index.html");

        // Apply kiosk flags
        applyKioskMode();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && kioskEnabled) {
            applyKioskMode();
        }
    }

    public void toggleKeepScreenOn(boolean keepOn) {
        if (keepOn) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    }

    public void toggleKioskMode(boolean enable) {
        this.kioskEnabled = enable;
        if (enable) {
            applyKioskMode();
        } else {
            clearKioskMode();
        }
    }

    private void applyKioskMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            // Android 8 (API 26) - Oreo support
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN);
        }
    }

    private void clearKioskMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("if (typeof window.handleBackPress === 'function') { window.handleBackPress(); } else { false; }", value -> {
                if ("false".equals(value) || value == null) {
                    // Prevent accidental kiosk close on tablet
                }
            });
        }
    }

    // ========================================================
    // IN-APP APK UPDATER (OVERWRITE WITHOUT LOSING DATA)
    // ========================================================
    public void promptInstallUpdate() {
        File downloadDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        String[] candidateNames = new String[]{
                "PanelLlaves_Release_Android8.apk",
                "app-release.apk",
                "PanelLlaves.apk",
                "panelllaves.apk"
        };
        File foundApk = null;
        if (downloadDir != null && downloadDir.exists()) {
            for (String name : candidateNames) {
                File candidate = new File(downloadDir, name);
                if (candidate.exists() && candidate.isFile() && candidate.length() > 500000) {
                    foundApk = candidate;
                    break;
                }
            }
        }
        if (foundApk == null) {
            File extDir = Environment.getExternalStorageDirectory();
            if (extDir != null && extDir.exists()) {
                for (String name : candidateNames) {
                    File candidate = new File(extDir, name);
                    if (candidate.exists() && candidate.isFile() && candidate.length() > 500000) {
                        foundApk = candidate;
                        break;
                    }
                }
            }
        }

        if (foundApk != null) {
            installApkFile(foundApk);
        } else {
            openApkPicker();
        }
    }

    public void openApkPicker() {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("*/*");
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/vnd.android.package-archive", "application/octet-stream"});
            startActivityForResult(Intent.createChooser(intent, "Seleccionar APK de actualización"), REQUEST_CODE_PICK_APK);
        } catch (Exception e) {
            Toast.makeText(this, "Error abriendo selector: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    public void installApkFile(File apkFile) {
        if (apkFile == null || !apkFile.exists()) {
            Toast.makeText(this, "Archivo APK no encontrado", Toast.LENGTH_SHORT).show();
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (!getPackageManager().canRequestPackageInstalls()) {
                pendingApkFile = apkFile;
                Intent unknownIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                unknownIntent.setData(Uri.parse("package:" + getPackageName()));
                startActivityForResult(unknownIntent, REQUEST_CODE_UNKNOWN_SOURCES);
                Toast.makeText(this, "Permite 'Instalar aplicaciones desconocidas' para continuar", Toast.LENGTH_LONG).show();
                return;
            }
        }

        try {
            File installableApk = new File(getCacheDir(), "update_package.apk");
            if (!apkFile.getAbsolutePath().equals(installableApk.getAbsolutePath())) {
                try (InputStream in = new FileInputStream(apkFile);
                     FileOutputStream out = new FileOutputStream(installableApk)) {
                    byte[] buffer = new byte[8192];
                    int len;
                    while ((len = in.read(buffer)) > 0) {
                        out.write(buffer, 0, len);
                    }
                    out.flush();
                }
            } else {
                installableApk = apkFile;
            }

            Uri apkUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    installableApk
            );

            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            installIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(installIntent);
        } catch (Exception e) {
            e.printStackTrace();
            Toast.makeText(this, "Error al iniciar instalación: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_CODE_UNKNOWN_SOURCES) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && getPackageManager().canRequestPackageInstalls()) {
                if (pendingApkFile != null) {
                    installApkFile(pendingApkFile);
                    pendingApkFile = null;
                }
            }
        } else if (requestCode == REQUEST_CODE_PICK_APK && resultCode == RESULT_OK && data != null) {
            Uri uri = data.getData();
            if (uri != null) {
                new Thread(() -> {
                    try {
                        File cacheApk = new File(getCacheDir(), "update_package.apk");
                        try (InputStream in = getContentResolver().openInputStream(uri);
                             FileOutputStream out = new FileOutputStream(cacheApk)) {
                            byte[] buffer = new byte[8192];
                            int len;
                            while ((len = in.read(buffer)) > 0) {
                                out.write(buffer, 0, len);
                            }
                            out.flush();
                        }
                        runOnUiThread(() -> installApkFile(cacheApk));
                    } catch (Exception e) {
                        e.printStackTrace();
                        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Error leyendo APK: " + e.getMessage(), Toast.LENGTH_SHORT).show());
                    }
                }).start();
            }
        } else if (requestCode == REQUEST_CODE_FILE_CHOOSER) {
            if (uploadMessage != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    String dataString = data.getDataString();
                    if (dataString != null) {
                        results = new Uri[]{Uri.parse(dataString)};
                    } else if (data.getClipData() != null) {
                        int num = data.getClipData().getItemCount();
                        results = new Uri[num];
                        for (int i = 0; i < num; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    }
                }
                uploadMessage.onReceiveValue(results);
                uploadMessage = null;
            }
        } else if (requestCode == REQUEST_CODE_PICK_BACKUP && resultCode == RESULT_OK && data != null) {
            Uri uri = data.getData();
            if (uri != null) {
                new Thread(() -> {
                    try (InputStream in = getContentResolver().openInputStream(uri);
                         BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                        StringBuilder sb = new StringBuilder();
                        String line;
                        while ((line = reader.readLine()) != null) {
                            sb.append(line).append("\n");
                        }
                        String jsonContent = sb.toString();
                        runOnUiThread(() -> {
                            webView.evaluateJavascript("if (typeof window.handleImportedBackupJson === 'function') { window.handleImportedBackupJson(" + JSONObject.quote(jsonContent) + "); }", null);
                        });
                    } catch (Exception e) {
                        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Error leyendo copia: " + e.getMessage(), Toast.LENGTH_LONG).show());
                    }
                }).start();
            }
        }
    }

    public void openBackupPicker() {
        try {
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.setType("*/*");
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
            startActivityForResult(Intent.createChooser(intent, "Seleccionar copia de seguridad (.json)"), REQUEST_CODE_PICK_BACKUP);
        } catch (Exception e) {
            Toast.makeText(this, "Error abriendo selector: " + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }
}
