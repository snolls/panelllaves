package com.antigravity.panelllaves;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class WebAppInterface {

    private final MainActivity activity;
    private final DatabaseHelper dbHelper;

    public WebAppInterface(MainActivity activity) {
        this.activity = activity;
        this.dbHelper = new DatabaseHelper(activity);
    }

    @JavascriptInterface
    public void hideKeyboard() {
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                InputMethodManager imm = (InputMethodManager) activity.getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) {
                    View view = activity.getCurrentFocus();
                    View webView = activity.findViewById(R.id.webView);
                    if (view != null) {
                        imm.hideSoftInputFromWindow(view.getWindowToken(), 0);
                        view.clearFocus();
                    }
                    if (webView != null) {
                        imm.hideSoftInputFromWindow(webView.getWindowToken(), 0);
                        webView.clearFocus();
                    }
                }
            } catch (Exception ignored) {}
        });
    }

    @JavascriptInterface
    public void promptApkUpdate() {
        if (activity != null) {
            activity.runOnUiThread(activity::promptInstallUpdate);
        }
    }

    @JavascriptInterface
    public void openApkPicker() {
        if (activity != null) {
            activity.runOnUiThread(activity::openApkPicker);
        }
    }

    @JavascriptInterface
    public String getAppVersionInfo() {
        JSONObject obj = new JSONObject();
        try {
            if (activity != null) {
                android.content.pm.PackageInfo pInfo = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
                obj.put("versionName", pInfo.versionName);
                obj.put("versionCode", pInfo.versionCode);
            } else {
                obj.put("versionName", "1.0.2");
                obj.put("versionCode", 2);
            }
        } catch (Exception e) {
            try {
                obj.put("versionName", "1.0.2");
                obj.put("versionCode", 2);
            } catch (Exception ignored) {}
        }
        return obj.toString();
    }

    @JavascriptInterface
    public String getKeys() {
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT * FROM keys WHERE is_active = 1 ORDER BY status DESC, name ASC", null);
        JSONArray arr = DatabaseHelper.cursorToJson(cursor);
        cursor.close();
        return arr.toString();
    }

    @JavascriptInterface
    public String getWorkers() {
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT * FROM workers WHERE is_active = 1 ORDER BY name ASC", null);
        JSONArray arr = DatabaseHelper.cursorToJson(cursor);
        cursor.close();
        return arr.toString();
    }

    @JavascriptInterface
    public String getMovements(int limit) {
        try {
            SQLiteDatabase db = dbHelper.getReadableDatabase();
            String query = "SELECT id, key_id, key_name, key_code, borrower_name, borrower_dept, reason, borrow_time, borrow_signature, return_time, return_signature, return_notes, status FROM movements ORDER BY id DESC" + (limit > 0 ? " LIMIT " + limit : "");
            Cursor cursor = db.rawQuery(query, null);
            JSONArray arr = DatabaseHelper.cursorToJson(cursor);
            cursor.close();
            return arr.toString();
        } catch (Exception e) {
            e.printStackTrace();
            return "[]";
        }
    }

    @JavascriptInterface
    public String getSettings() {
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT key, value FROM settings", null);
        JSONObject obj = new JSONObject();
        try {
            while (cursor.moveToNext()) {
                obj.put(cursor.getString(0), cursor.getString(1));
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        cursor.close();
        return obj.toString();
    }

    @JavascriptInterface
    public boolean verifyAdminUserPin(int adminId, String pin) {
        if (pin == null) return false;
        String cleanPin = pin.trim();
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        boolean valid = false;
        try {
            Cursor cursor = db.rawQuery("SELECT id FROM administrators WHERE id = ? AND pin = ?", new String[]{String.valueOf(adminId), cleanPin});
            if (cursor.moveToFirst()) {
                valid = true;
            }
            cursor.close();
        } catch (Exception ignored) {}

        if (!valid && adminId == 1) {
            try {
                Cursor cursor = db.rawQuery("SELECT value FROM settings WHERE key = 'admin_pin'", null);
                if (cursor.moveToFirst()) {
                    String savedPin = cursor.getString(0);
                    valid = savedPin != null && savedPin.equals(cleanPin);
                }
                cursor.close();
            } catch (Exception ignored) {}
        }
        return valid;
    }

    @JavascriptInterface
    public boolean verifyAdminPin(String pin) {
        if (pin == null) return false;
        String cleanPin = pin.trim();
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        boolean valid = false;

        // 1. Check administrators table
        try {
            Cursor cursor = db.rawQuery("SELECT id FROM administrators WHERE pin = ?", new String[]{cleanPin});
            if (cursor.moveToFirst()) {
                valid = true;
            }
            cursor.close();
        } catch (Exception ignored) {}

        // 2. Fallback to settings
        if (!valid) {
            try {
                Cursor cursor = db.rawQuery("SELECT value FROM settings WHERE key = 'admin_pin'", null);
                if (cursor.moveToFirst()) {
                    String savedPin = cursor.getString(0);
                    valid = savedPin != null && savedPin.equals(cleanPin);
                }
                cursor.close();
            } catch (Exception ignored) {}
        }
        return valid;
    }

    @JavascriptInterface
    public String getAdministrators() {
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        JSONArray arr = new JSONArray();
        try {
            Cursor cursor = db.rawQuery("SELECT id, name, pin, role, created_at FROM administrators ORDER BY id ASC", null);
            arr = DatabaseHelper.cursorToJson(cursor);
            cursor.close();
        } catch (Exception e) {
            e.printStackTrace();
        }
        return arr.toString();
    }

    @JavascriptInterface
    public String addAdministrator(String name, String pin, String role) {
        JSONObject res = new JSONObject();
        try {
            if (name == null || name.trim().isEmpty()) {
                res.put("success", false);
                res.put("message", "El nombre es obligatorio");
                return res.toString();
            }
            if (pin == null || pin.trim().length() < 4) {
                res.put("success", false);
                res.put("message", "El PIN debe tener al menos 4 dígitos");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("name", name.trim());
            cv.put("pin", pin.trim());
            cv.put("role", (role != null && !role.trim().isEmpty()) ? role.trim() : "Supervisor");
            cv.put("created_at", System.currentTimeMillis());

            Cursor c = db.rawQuery("SELECT id FROM administrators WHERE name = ?", new String[]{name.trim()});
            long id;
            if (c != null && c.moveToFirst()) {
                long existingId = c.getLong(0);
                c.close();
                int rows = db.update("administrators", cv, "id = ?", new String[]{String.valueOf(existingId)});
                id = (rows > 0) ? existingId : -1;
            } else {
                if (c != null) c.close();
                id = db.insert("administrators", null, cv);
            }

            if (id > 0) {
                res.put("success", true);
                res.put("id", id);
                res.put("message", "Supervisor añadido correctamente");
            } else {
                res.put("success", false);
                res.put("message", "Error al registrar el supervisor");
            }
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String updateAdministrator(int id, String name, String newPin, String role) {
        JSONObject res = new JSONObject();
        try {
            if (name == null || name.trim().isEmpty()) {
                res.put("success", false);
                res.put("message", "El nombre es obligatorio");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("name", name.trim());
            if (newPin != null && !newPin.trim().isEmpty()) {
                if (newPin.trim().length() < 4) {
                    res.put("success", false);
                    res.put("message", "El PIN debe tener al menos 4 dígitos");
                    return res.toString();
                }
                cv.put("pin", newPin.trim());
                if (id == 1 || "Administrador".equals(name.trim())) {
                    ContentValues sCv = new ContentValues();
                    sCv.put("value", newPin.trim());
                    db.update("settings", sCv, "key = 'admin_pin'", null);
                }
            }
            if (role != null && !role.trim().isEmpty()) {
                cv.put("role", role.trim());
            }
            int rows = db.update("administrators", cv, "id = ?", new String[]{String.valueOf(id)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Administrador actualizado" : "Error al actualizar");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteAdministrator(int id) {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            Cursor c = db.rawQuery("SELECT COUNT(*) FROM administrators", null);
            int count = 0;
            if (c.moveToFirst()) count = c.getInt(0);
            c.close();

            if (count <= 1) {
                res.put("success", false);
                res.put("message", "No se puede eliminar el único administrador existente");
                return res.toString();
            }

            int rows = db.delete("administrators", "id = ?", new String[]{String.valueOf(id)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Supervisor eliminado" : "Error al eliminar supervisor");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteAdministrator(String idStr) {
        try {
            return deleteAdministrator(Integer.parseInt(idStr.trim()));
        } catch (Exception e) {
            return "{\"success\":false,\"message\":\"ID de supervisor inválido\"}";
        }
    }

    @JavascriptInterface
    public String updateAdminPin(String oldPin, String newPin) {
        JSONObject res = new JSONObject();
        try {
            if (!verifyAdminPin(oldPin)) {
                res.put("success", false);
                res.put("message", "PIN actual incorrecto");
                return res.toString();
            }
            if (newPin == null || newPin.trim().length() < 4) {
                res.put("success", false);
                res.put("message", "El nuevo PIN debe tener al menos 4 dígitos");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();

            // Update in settings
            ContentValues cv = new ContentValues();
            cv.put("value", newPin.trim());
            db.update("settings", cv, "key = 'admin_pin'", null);

            // Update in administrators table for matching pin or first admin
            ContentValues adminCv = new ContentValues();
            adminCv.put("pin", newPin.trim());
            int updated = db.update("administrators", adminCv, "pin = ?", new String[]{oldPin.trim()});
            if (updated == 0) {
                updated = db.update("administrators", adminCv, "name = 'Administrador'", null);
            }
            if (updated == 0) {
                db.update("administrators", adminCv, "id = 1", null);
            }

            res.put("success", true);
            res.put("message", "PIN actualizado correctamente");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String borrowKey(int keyId, String borrowerName, String borrowerDept, String reason, String signature) {
        JSONObject res = new JSONObject();
        SQLiteDatabase db = dbHelper.getWritableDatabase();
        db.beginTransaction();
        try {
            // Verify key exists and is available
            Cursor c = db.rawQuery("SELECT name, code, status FROM keys WHERE id = ?", new String[]{String.valueOf(keyId)});
            if (!c.moveToFirst()) {
                c.close();
                res.put("success", false);
                res.put("message", "Llave no encontrada");
                return res.toString();
            }
            String keyName = c.getString(0);
            String keyCode = c.getString(1);
            String status = c.getString(2);
            c.close();

            if (!"AVAILABLE".equals(status)) {
                res.put("success", false);
                res.put("message", "La llave ya está prestada actualmente");
                return res.toString();
            }

            long now = System.currentTimeMillis();

            // Insert movement record
            ContentValues movCv = new ContentValues();
            movCv.put("key_id", keyId);
            movCv.put("key_name", keyName);
            movCv.put("key_code", keyCode);
            movCv.put("borrower_name", borrowerName);
            movCv.put("borrower_dept", borrowerDept);
            movCv.put("reason", reason);
            movCv.put("borrow_time", now);
            movCv.put("borrow_signature", signature);
            movCv.put("status", "ACTIVE");
            long movementId = db.insert("movements", null, movCv);

            // Update key status
            ContentValues keyCv = new ContentValues();
            keyCv.put("status", "IN_USE");
            keyCv.put("current_borrower_name", borrowerName);
            keyCv.put("current_borrower_dept", borrowerDept);
            keyCv.put("current_reason", reason);
            keyCv.put("current_borrow_time", now);
            keyCv.put("current_movement_id", movementId);
            db.update("keys", keyCv, "id = ?", new String[]{String.valueOf(keyId)});

            db.setTransactionSuccessful();
            res.put("success", true);
            res.put("movementId", movementId);
            res.put("message", "Llave retirada con éxito");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        } finally {
            db.endTransaction();
        }
        return res.toString();
    }

    @JavascriptInterface
    public String returnKey(int keyId, String notes, String returnSignature) {
        JSONObject res = new JSONObject();
        SQLiteDatabase db = dbHelper.getWritableDatabase();
        db.beginTransaction();
        try {
            Cursor c = db.rawQuery("SELECT current_movement_id, status FROM keys WHERE id = ?", new String[]{String.valueOf(keyId)});
            if (!c.moveToFirst()) {
                c.close();
                res.put("success", false);
                res.put("message", "Llave no encontrada");
                return res.toString();
            }
            long movementId = c.getLong(0);
            String status = c.getString(1);
            c.close();

            if (!"IN_USE".equals(status)) {
                res.put("success", false);
                res.put("message", "La llave ya está disponible");
                return res.toString();
            }

            long now = System.currentTimeMillis();

            // Update movement record
            ContentValues movCv = new ContentValues();
            movCv.put("return_time", now);
            movCv.put("return_signature", returnSignature);
            movCv.put("return_notes", notes);
            movCv.put("status", "RETURNED");
            db.update("movements", movCv, "id = ?", new String[]{String.valueOf(movementId)});

            // Update key to AVAILABLE
            ContentValues keyCv = new ContentValues();
            keyCv.put("status", "AVAILABLE");
            keyCv.putNull("current_borrower_name");
            keyCv.putNull("current_borrower_dept");
            keyCv.putNull("current_reason");
            keyCv.putNull("current_borrow_time");
            keyCv.putNull("current_movement_id");
            db.update("keys", keyCv, "id = ?", new String[]{String.valueOf(keyId)});

            db.setTransactionSuccessful();
            res.put("success", true);
            res.put("message", "Llave devuelta con éxito");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        } finally {
            db.endTransaction();
        }
        return res.toString();
    }

    @JavascriptInterface
    public String addKey(String name, String code, String location, String category) {
        JSONObject res = new JSONObject();
        try {
            if (name == null || name.trim().isEmpty() || code == null || code.trim().isEmpty()) {
                res.put("success", false);
                res.put("message", "Nombre y código son obligatorios");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("name", name.trim());
            cv.put("code", code.trim());
            cv.put("location", location != null ? location.trim() : "");
            cv.put("category", category != null ? category.trim() : "General");
            cv.put("status", "AVAILABLE");
            cv.put("is_active", 1);

            Cursor c = db.rawQuery("SELECT id FROM keys WHERE code = ?", new String[]{code.trim()});
            long id;
            if (c != null && c.moveToFirst()) {
                long existingId = c.getLong(0);
                c.close();
                int rows = db.update("keys", cv, "id = ?", new String[]{String.valueOf(existingId)});
                id = (rows > 0) ? existingId : -1;
            } else {
                if (c != null) c.close();
                id = db.insertWithOnConflict("keys", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
            }

            if (id > 0) {
                res.put("success", true);
                res.put("id", id);
                res.put("message", "Llave registrada en el panel");
            } else {
                res.put("success", false);
                res.put("message", "Error al guardar la llave");
            }
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String updateKey(int keyId, String name, String code, String location, String category) {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("name", name);
            cv.put("code", code);
            cv.put("location", location);
            cv.put("category", category);
            int rows = db.update("keys", cv, "id = ?", new String[]{String.valueOf(keyId)});
            res.put("success", rows > 0);
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteKey(int keyId) {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("is_active", 0);
            int rows = db.update("keys", cv, "id = ?", new String[]{String.valueOf(keyId)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Llave retirada del catálogo" : "Llave no encontrada");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteKey(String keyIdStr) {
        try {
            return deleteKey(Integer.parseInt(keyIdStr.trim()));
        } catch (Exception e) {
            return "{\"success\":false,\"message\":\"ID de llave inválido\"}";
        }
    }

    @JavascriptInterface
    public String addWorker(String name, String dni, String department) {
        JSONObject res = new JSONObject();
        try {
            if (name == null || name.trim().isEmpty()) {
                res.put("success", false);
                res.put("message", "El nombre es obligatorio");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("name", name.trim());
            cv.put("dni", dni != null ? dni.trim() : "");
            cv.put("department", department != null ? department.trim() : "");
            cv.put("pin", "1234");
            cv.put("is_active", 1);

            Cursor c = db.rawQuery("SELECT id FROM workers WHERE name = ?", new String[]{name.trim()});
            long id;
            if (c != null && c.moveToFirst()) {
                long existingId = c.getLong(0);
                c.close();
                int rows = db.update("workers", cv, "id = ?", new String[]{String.valueOf(existingId)});
                id = (rows > 0) ? existingId : -1;
            } else {
                if (c != null) c.close();
                id = db.insertWithOnConflict("workers", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
            }

            res.put("success", id > 0);
            res.put("id", id);
            res.put("message", id > 0 ? "Compañero guardado correctamente" : "Error al guardar compañero");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteWorker(int workerId) {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("is_active", 0);
            int rows = db.update("workers", cv, "id = ?", new String[]{String.valueOf(workerId)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Compañero retirado de la lista" : "Compañero no encontrado");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String deleteWorker(String workerIdStr) {
        try {
            return deleteWorker(Integer.parseInt(workerIdStr.trim()));
        } catch (Exception e) {
            return "{\"success\":false,\"message\":\"ID de compañero inválido\"}";
        }
    }

    @JavascriptInterface
    public String updateWorkerPin(int workerId, String oldPin, String newPin) {
        JSONObject res = new JSONObject();
        try {
            if (newPin == null || newPin.trim().length() < 4) {
                res.put("success", false);
                res.put("message", "El nuevo PIN debe tener al menos 4 dígitos");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            Cursor c = db.rawQuery("SELECT pin FROM workers WHERE id = ?", new String[]{String.valueOf(workerId)});
            if (!c.moveToFirst()) {
                c.close();
                res.put("success", false);
                res.put("message", "Compañero no encontrado");
                return res.toString();
            }
            String currentPin = c.getString(0);
            if (currentPin == null || currentPin.isEmpty()) currentPin = "1234";
            c.close();

            if (oldPin == null || !oldPin.trim().equals(currentPin)) {
                res.put("success", false);
                res.put("message", "El PIN actual introducido no es correcto");
                return res.toString();
            }

            ContentValues cv = new ContentValues();
            cv.put("pin", newPin.trim());
            int rows = db.update("workers", cv, "id = ?", new String[]{String.valueOf(workerId)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Código PIN actualizado correctamente" : "Error al actualizar PIN");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String adminSetWorkerPin(int workerId, String newPin) {
        JSONObject res = new JSONObject();
        try {
            if (newPin == null || newPin.trim().length() < 4) {
                res.put("success", false);
                res.put("message", "El PIN debe tener al menos 4 dígitos");
                return res.toString();
            }
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("pin", newPin.trim());
            int rows = db.update("workers", cv, "id = ?", new String[]{String.valueOf(workerId)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "PIN de compañero actualizado" : "Error al actualizar");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public boolean verifyWorkerPin(int workerId, String pin) {
        if (pin == null) return false;
        String cleanPin = pin.trim();
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        boolean valid = false;
        try {
            Cursor c = db.rawQuery("SELECT pin FROM workers WHERE id = ?", new String[]{String.valueOf(workerId)});
            if (c.moveToFirst()) {
                String savedPin = c.getString(0);
                if (savedPin == null || savedPin.isEmpty()) savedPin = "1234";
                valid = savedPin.equals(cleanPin);
            }
            c.close();
        } catch (Exception ignored) {}
        return valid;
    }

    @JavascriptInterface
    public boolean verifyWorkerNamePin(String name, String pin) {
        if (name == null || pin == null) return false;
        String cleanName = name.trim();
        String cleanPin = pin.trim();
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        boolean valid = false;
        try {
            Cursor c = db.rawQuery("SELECT pin FROM workers WHERE LOWER(name) = LOWER(?) AND is_active = 1", new String[]{cleanName});
            if (c.moveToFirst()) {
                String savedPin = c.getString(0);
                if (savedPin == null || savedPin.isEmpty()) savedPin = "1234";
                valid = savedPin.equals(cleanPin);
            }
            c.close();
        } catch (Exception ignored) {}
        return valid;
    }

    @JavascriptInterface
    public String deleteMovement(long movementId) {
        return deleteMovementInternal(movementId);
    }

    @JavascriptInterface
    public String deleteMovement(int movementId) {
        return deleteMovementInternal((long) movementId);
    }

    @JavascriptInterface
    public String deleteMovement(String movementIdStr) {
        try {
            long id = Long.parseLong(movementIdStr.trim());
            return deleteMovementInternal(id);
        } catch (Exception e) {
            return "{\"success\":false,\"message\":\"ID de registro inválido\"}";
        }
    }

    private String deleteMovementInternal(long movementId) {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            int rows = db.delete("movements", "id = ?", new String[]{String.valueOf(movementId)});
            res.put("success", rows > 0);
            res.put("message", rows > 0 ? "Registro eliminado del historial" : "Registro no encontrado");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String clearAllMovements() {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            db.delete("movements", null, null);
            res.put("success", true);
            res.put("message", "Historial vaciado completamente");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String exportMovementsCsv() {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getReadableDatabase();
            File exportDir = new File(activity.getCacheDir(), "exports");
            if (!exportDir.exists()) exportDir.mkdirs();

            SimpleDateFormat sdfFile = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault());
            String fileName = "informe_completo_llaves_" + sdfFile.format(new Date()) + ".csv";
            File csvFile = new File(exportDir, fileName);

            FileOutputStream fos = new FileOutputStream(csvFile);
            OutputStreamWriter osw = new OutputStreamWriter(fos, StandardCharsets.UTF_8);
            SimpleDateFormat sdfDate = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault());

            // BOM for UTF-8 in Excel
            osw.write("\uFEFF");

            // 1. HISTORIAL DE MOVIMIENTOS
            osw.write("=== HISTORIAL DE MOVIMIENTOS Y REGISTROS ===\n");
            osw.write("ID;LLAVE;CODIGO;RESPONSABLE;DEPARTAMENTO;MOTIVO;FECHA_RETIRADA;FECHA_DEVOLUCION;DURACION_MIN;ESTADO;NOTAS\n");

            Cursor cursor = db.rawQuery("SELECT id, key_name, key_code, borrower_name, borrower_dept, reason, borrow_time, return_time, return_notes, status FROM movements ORDER BY id DESC", null);
            while (cursor.moveToNext()) {
                long id = cursor.getLong(0);
                String keyName = cursor.getString(1);
                String keyCode = cursor.getString(2);
                String borrower = cursor.getString(3);
                String dept = cursor.getString(4);
                String reason = cursor.getString(5);
                long bTime = cursor.getLong(6);
                long rTime = cursor.getLong(7);
                String notes = cursor.getString(8);
                String status = cursor.getString(9);

                String bDateStr = bTime > 0 ? sdfDate.format(new Date(bTime)) : "";
                String rDateStr = rTime > 0 ? sdfDate.format(new Date(rTime)) : "EN USO";
                long durationMin = (rTime > bTime && bTime > 0) ? (rTime - bTime) / (1000 * 60) : 0;

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%d\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(keyName),
                        escapeCsv(keyCode),
                        escapeCsv(borrower),
                        escapeCsv(dept),
                        escapeCsv(reason),
                        bDateStr,
                        rDateStr,
                        durationMin,
                        status,
                        escapeCsv(notes)
                ));
            }
            cursor.close();

            // 2. CATALOGO DE LLAVES
            osw.write("\n=== CATALOGO DE LLAVES DEL EDIFICIO ===\n");
            osw.write("ID;NOMBRE_LLAVE;CODIGO;UBICACION;CATEGORIA;ESTADO;RESPONSABLE_ACTUAL;DEPARTAMENTO;MOTIVO;FECHA_PRESTAMO\n");
            Cursor cKeys = db.rawQuery("SELECT id, name, code, location, category, status, current_borrower_name, current_borrower_dept, current_reason, current_borrow_time FROM keys WHERE is_active = 1 ORDER BY id ASC", null);
            while (cKeys.moveToNext()) {
                long id = cKeys.getLong(0);
                String name = cKeys.getString(1);
                String code = cKeys.getString(2);
                String loc = cKeys.getString(3);
                String cat = cKeys.getString(4);
                String status = cKeys.getString(5);
                String bName = cKeys.getString(6);
                String bDept = cKeys.getString(7);
                String bReason = cKeys.getString(8);
                long bTime = cKeys.getLong(9);
                String bDateStr = bTime > 0 ? sdfDate.format(new Date(bTime)) : "";

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(code),
                        escapeCsv(loc),
                        escapeCsv(cat),
                        status,
                        escapeCsv(bName),
                        escapeCsv(bDept),
                        escapeCsv(bReason),
                        bDateStr
                ));
            }
            cKeys.close();

            // 3. ADMINISTRADORES Y SUPERVISORES
            osw.write("\n=== SUPERVISORES Y RESPONSABLES ===\n");
            osw.write("ID;NOMBRE;ROL;FECHA_ALTA\n");
            Cursor cAdms = db.rawQuery("SELECT id, name, role, created_at FROM administrators ORDER BY id ASC", null);
            while (cAdms.moveToNext()) {
                long id = cAdms.getLong(0);
                String name = cAdms.getString(1);
                String role = cAdms.getString(2);
                long cTime = cAdms.getLong(3);
                String cDateStr = cTime > 0 ? sdfDate.format(new Date(cTime)) : "";

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(role),
                        cDateStr
                ));
            }
            cAdms.close();

            // 4. PERSONAL TECNICO
            osw.write("\n=== PERSONAL TECNICO REGISTRADO ===\n");
            osw.write("ID;NOMBRE;LDAP;PERFIL_DEPARTAMENTO\n");
            Cursor cWorkers = db.rawQuery("SELECT id, name, dni, department FROM workers WHERE is_active = 1 ORDER BY id ASC", null);
            while (cWorkers.moveToNext()) {
                long id = cWorkers.getLong(0);
                String name = cWorkers.getString(1);
                String ldap = cWorkers.getString(2);
                String dept = cWorkers.getString(3);

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(ldap),
                        escapeCsv(dept)
                ));
            }
            cWorkers.close();

            osw.flush();
            osw.close();

            shareCsv(csvFile, "Exportar Informe Completo", "Informe Completo Registro de Llaves");

            res.put("success", true);
            res.put("path", csvFile.getAbsolutePath());
            res.put("message", "Informe completo generado: " + fileName);
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String exportKeysCsv() {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getReadableDatabase();
            File exportDir = new File(activity.getCacheDir(), "exports");
            if (!exportDir.exists()) exportDir.mkdirs();

            SimpleDateFormat sdfFile = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault());
            String fileName = "catalogo_llaves_" + sdfFile.format(new Date()) + ".csv";
            File csvFile = new File(exportDir, fileName);

            FileOutputStream fos = new FileOutputStream(csvFile);
            OutputStreamWriter osw = new OutputStreamWriter(fos, StandardCharsets.UTF_8);
            SimpleDateFormat sdfDate = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault());

            osw.write("\uFEFF");
            osw.write("ID;NOMBRE_LLAVE;CODIGO;UBICACION;CATEGORIA;ESTADO;RESPONSABLE_ACTUAL;DEPARTAMENTO;MOTIVO;FECHA_PRESTAMO\n");

            Cursor cKeys = db.rawQuery("SELECT id, name, code, location, category, status, current_borrower_name, current_borrower_dept, current_reason, current_borrow_time FROM keys WHERE is_active = 1 ORDER BY id ASC", null);
            while (cKeys.moveToNext()) {
                long id = cKeys.getLong(0);
                String name = cKeys.getString(1);
                String code = cKeys.getString(2);
                String loc = cKeys.getString(3);
                String cat = cKeys.getString(4);
                String status = cKeys.getString(5);
                String bName = cKeys.getString(6);
                String bDept = cKeys.getString(7);
                String bReason = cKeys.getString(8);
                long bTime = cKeys.getLong(9);
                String bDateStr = bTime > 0 ? sdfDate.format(new Date(bTime)) : "";

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(code),
                        escapeCsv(loc),
                        escapeCsv(cat),
                        status,
                        escapeCsv(bName),
                        escapeCsv(bDept),
                        escapeCsv(bReason),
                        bDateStr
                ));
            }
            cKeys.close();
            osw.flush();
            osw.close();

            shareCsv(csvFile, "Exportar Catálogo Llaves", "Catálogo Llaves");

            res.put("success", true);
            res.put("path", csvFile.getAbsolutePath());
            res.put("message", "Catálogo de llaves exportado: " + fileName);
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String exportAdministratorsCsv() {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getReadableDatabase();
            File exportDir = new File(activity.getCacheDir(), "exports");
            if (!exportDir.exists()) exportDir.mkdirs();

            SimpleDateFormat sdfFile = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault());
            String fileName = "supervisores_personal_" + sdfFile.format(new Date()) + ".csv";
            File csvFile = new File(exportDir, fileName);

            FileOutputStream fos = new FileOutputStream(csvFile);
            OutputStreamWriter osw = new OutputStreamWriter(fos, StandardCharsets.UTF_8);
            SimpleDateFormat sdfDate = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault());

            osw.write("\uFEFF");
            osw.write("=== SUPERVISORES Y RESPONSABLES ===\n");
            osw.write("ID;NOMBRE;ROL;FECHA_ALTA\n");

            Cursor cAdms = db.rawQuery("SELECT id, name, role, created_at FROM administrators ORDER BY id ASC", null);
            while (cAdms.moveToNext()) {
                long id = cAdms.getLong(0);
                String name = cAdms.getString(1);
                String role = cAdms.getString(2);
                long cTime = cAdms.getLong(3);
                String cDateStr = cTime > 0 ? sdfDate.format(new Date(cTime)) : "";

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(role),
                        cDateStr
                ));
            }
            cAdms.close();

            osw.write("\n=== PERSONAL TECNICO REGISTRADO ===\n");
            osw.write("ID;NOMBRE;LDAP;PERFIL_DEPARTAMENTO\n");
            Cursor cWorkers = db.rawQuery("SELECT id, name, dni, department FROM workers WHERE is_active = 1 ORDER BY id ASC", null);
            while (cWorkers.moveToNext()) {
                long id = cWorkers.getLong(0);
                String name = cWorkers.getString(1);
                String ldap = cWorkers.getString(2);
                String dept = cWorkers.getString(3);

                osw.write(String.format(Locale.getDefault(),
                        "\"%d\";\"%s\";\"%s\";\"%s\"\n",
                        id,
                        escapeCsv(name),
                        escapeCsv(ldap),
                        escapeCsv(dept)
                ));
            }
            cWorkers.close();

            osw.flush();
            osw.close();

            shareCsv(csvFile, "Exportar Supervisores y Personal", "Supervisores y Personal Técnico");

            res.put("success", true);
            res.put("path", csvFile.getAbsolutePath());
            res.put("message", "Personal y supervisores exportados: " + fileName);
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    private void shareCsv(File csvFile, String chooserTitle, String subject) {
        Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", csvFile);
        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType("text/csv");
        sendIntent.putExtra(Intent.EXTRA_STREAM, uri);
        sendIntent.putExtra(Intent.EXTRA_SUBJECT, subject);
        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        activity.startActivity(Intent.createChooser(sendIntent, chooserTitle));
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        return val.replace("\"", "\"\"");
    }

    @JavascriptInterface
    public void vibrate(int durationMs) {
        try {
            Vibrator v = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(durationMs > 0 ? durationMs : 50, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(durationMs > 0 ? durationMs : 50);
                }
            }
        } catch (Exception ignored) {}
    }

    @JavascriptInterface
    public void setKeepScreenOn(boolean keepOn) {
        activity.runOnUiThread(() -> {
            activity.toggleKeepScreenOn(keepOn);
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("value", String.valueOf(keepOn));
            db.update("settings", cv, "key = 'keep_screen_on'", null);
        });
    }

    @JavascriptInterface
    public void setKioskMode(boolean enable) {
        activity.runOnUiThread(() -> {
            activity.toggleKioskMode(enable);
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("value", String.valueOf(enable));
            db.update("settings", cv, "key = 'kiosk_mode'", null);
        });
    }

    @JavascriptInterface
    public String exportBackupJson() {
        JSONObject res = new JSONObject();
        try {
            SQLiteDatabase db = dbHelper.getReadableDatabase();
            JSONObject backup = new JSONObject();
            backup.put("app", "PanelLlaves");
            backup.put("version", 1);
            backup.put("timestamp", System.currentTimeMillis());
            SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault());
            backup.put("date", sdf.format(new Date()));

            // 1. Keys
            Cursor cKeys = db.rawQuery("SELECT name, code, location, category, status, is_active FROM keys", null);
            backup.put("keys", DatabaseHelper.cursorToJson(cKeys));
            cKeys.close();

            // 2. Workers
            Cursor cWorkers = db.rawQuery("SELECT name, dni, department, pin, is_active FROM workers", null);
            backup.put("workers", DatabaseHelper.cursorToJson(cWorkers));
            cWorkers.close();

            // 3. Administrators
            Cursor cAdmins = db.rawQuery("SELECT name, pin, role, created_at FROM administrators", null);
            backup.put("administrators", DatabaseHelper.cursorToJson(cAdmins));
            cAdmins.close();

            String jsonStr = backup.toString(2);

            File exportDir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "PanelLlaves");
            if (!exportDir.exists()) exportDir.mkdirs();
            if (!exportDir.exists()) {
                exportDir = new File(activity.getCacheDir(), "exports");
                if (!exportDir.exists()) exportDir.mkdirs();
            }

            SimpleDateFormat sdfFile = new SimpleDateFormat("yyyyMMdd_HHmmss", Locale.getDefault());
            String fileName = "copia_panelllaves_" + sdfFile.format(new Date()) + ".json";
            File jsonFile = new File(exportDir, fileName);

            try (FileOutputStream fos = new FileOutputStream(jsonFile);
                 OutputStreamWriter osw = new OutputStreamWriter(fos, StandardCharsets.UTF_8)) {
                osw.write(jsonStr);
                osw.flush();
            }

            shareFile(jsonFile, "application/json", "Exportar Copia de Seguridad", "Copia de Seguridad - Panel de Llaves");

            res.put("success", true);
            res.put("path", jsonFile.getAbsolutePath());
            res.put("fileName", fileName);
            res.put("message", "Copia guardada en Descargas: " + fileName);
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", e.getMessage());
            } catch (Exception ignored) {}
        }
        return res.toString();
    }

    @JavascriptInterface
    public String importBackupData(String jsonString) {
        JSONObject res = new JSONObject();
        if (jsonString == null || jsonString.trim().isEmpty()) {
            try {
                res.put("success", false);
                res.put("message", "El contenido de la copia está vacío");
            } catch (Exception ignored) {}
            return res.toString();
        }

        SQLiteDatabase db = dbHelper.getWritableDatabase();
        db.beginTransaction();
        int keysCount = 0;
        int workersCount = 0;
        int adminsCount = 0;

        try {
            JSONObject backup = new JSONObject(jsonString);

            // 1. Keys
            if (backup.has("keys")) {
                JSONArray keysArr = backup.getJSONArray("keys");
                for (int i = 0; i < keysArr.length(); i++) {
                    JSONObject k = keysArr.getJSONObject(i);
                    String code = k.optString("code", "").trim();
                    String name = k.optString("name", "").trim();
                    if (code.isEmpty() || name.isEmpty()) continue;

                    ContentValues cv = new ContentValues();
                    cv.put("name", name);
                    cv.put("code", code);
                    cv.put("location", k.optString("location", ""));
                    cv.put("category", k.optString("category", "General"));
                    cv.put("status", k.optString("status", "AVAILABLE"));
                    cv.put("is_active", k.optInt("is_active", 1));

                    Cursor c = db.rawQuery("SELECT id FROM keys WHERE code = ?", new String[]{code});
                    if (c != null && c.moveToFirst()) {
                        long existingId = c.getLong(0);
                        c.close();
                        db.update("keys", cv, "id = ?", new String[]{String.valueOf(existingId)});
                    } else {
                        if (c != null) c.close();
                        db.insertWithOnConflict("keys", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
                    }
                    keysCount++;
                }
            }

            // 2. Workers
            if (backup.has("workers")) {
                JSONArray workersArr = backup.getJSONArray("workers");
                for (int i = 0; i < workersArr.length(); i++) {
                    JSONObject w = workersArr.getJSONObject(i);
                    String name = w.optString("name", "").trim();
                    if (name.isEmpty()) continue;

                    ContentValues cv = new ContentValues();
                    cv.put("name", name);
                    cv.put("dni", w.optString("dni", ""));
                    cv.put("department", w.optString("department", ""));
                    cv.put("pin", w.optString("pin", "1234"));
                    cv.put("is_active", w.optInt("is_active", 1));

                    Cursor c = db.rawQuery("SELECT id FROM workers WHERE name = ?", new String[]{name});
                    if (c != null && c.moveToFirst()) {
                        long existingId = c.getLong(0);
                        c.close();
                        db.update("workers", cv, "id = ?", new String[]{String.valueOf(existingId)});
                    } else {
                        if (c != null) c.close();
                        db.insertWithOnConflict("workers", null, cv, SQLiteDatabase.CONFLICT_REPLACE);
                    }
                    workersCount++;
                }
            }

            // 3. Administrators
            if (backup.has("administrators")) {
                JSONArray adminsArr = backup.getJSONArray("administrators");
                for (int i = 0; i < adminsArr.length(); i++) {
                    JSONObject a = adminsArr.getJSONObject(i);
                    String name = a.optString("name", "").trim();
                    if (name.isEmpty()) continue;

                    ContentValues cv = new ContentValues();
                    cv.put("name", name);
                    cv.put("pin", a.optString("pin", "1234"));
                    cv.put("role", a.optString("role", "Supervisor"));
                    cv.put("created_at", a.optLong("created_at", System.currentTimeMillis()));

                    Cursor c = db.rawQuery("SELECT id FROM administrators WHERE name = ?", new String[]{name});
                    if (c != null && c.moveToFirst()) {
                        long existingId = c.getLong(0);
                        c.close();
                        db.update("administrators", cv, "id = ?", new String[]{String.valueOf(existingId)});
                    } else {
                        if (c != null) c.close();
                        db.insert("administrators", null, cv);
                    }
                    adminsCount++;
                }
            }

            db.setTransactionSuccessful();
            res.put("success", true);
            res.put("keys_imported", keysCount);
            res.put("workers_imported", workersCount);
            res.put("admins_imported", adminsCount);
            res.put("message", "Importados con éxito: " + keysCount + " llaves y " + (workersCount + adminsCount) + " usuarios.");
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("message", "Error al importar datos: " + e.getMessage());
            } catch (Exception ignored) {}
        } finally {
            db.endTransaction();
        }
        return res.toString();
    }

    @JavascriptInterface
    public void openBackupPicker() {
        activity.runOnUiThread(activity::openBackupPicker);
    }

    private void shareFile(File file, String mimeType, String chooserTitle, String subject) {
        Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", file);
        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType(mimeType);
        sendIntent.putExtra(Intent.EXTRA_STREAM, uri);
        sendIntent.putExtra(Intent.EXTRA_SUBJECT, subject);
        sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        activity.startActivity(Intent.createChooser(sendIntent, chooserTitle));
    }
}
