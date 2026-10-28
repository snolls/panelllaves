package com.antigravity.panelllaves;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import org.json.JSONArray;
import org.json.JSONObject;

public class DatabaseHelper extends SQLiteOpenHelper {

    private static final String DATABASE_NAME = "key_control.db";
    private static final int DATABASE_VERSION = 5;

    public DatabaseHelper(Context context) {
        super(context, DATABASE_NAME, null, DATABASE_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        // Table: keys
        db.execSQL("CREATE TABLE keys (" +
                "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                "name TEXT NOT NULL, " +
                "code TEXT NOT NULL UNIQUE, " +
                "location TEXT, " +
                "category TEXT, " +
                "status TEXT DEFAULT 'AVAILABLE', " +
                "current_borrower_name TEXT, " +
                "current_borrower_dept TEXT, " +
                "current_reason TEXT, " +
                "current_borrow_time INTEGER, " +
                "current_movement_id INTEGER, " +
                "is_active INTEGER DEFAULT 1)");

        // Table: workers
        db.execSQL("CREATE TABLE workers (" +
                "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                "name TEXT NOT NULL, " +
                "dni TEXT, " +
                "department TEXT, " +
                "pin TEXT DEFAULT '1234', " +
                "is_active INTEGER DEFAULT 1)");

        // Table: movements
        db.execSQL("CREATE TABLE movements (" +
                "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                "key_id INTEGER NOT NULL, " +
                "key_name TEXT NOT NULL, " +
                "key_code TEXT NOT NULL, " +
                "borrower_name TEXT NOT NULL, " +
                "borrower_dept TEXT, " +
                "reason TEXT, " +
                "borrow_time INTEGER NOT NULL, " +
                "borrow_signature TEXT, " +
                "return_time INTEGER, " +
                "return_signature TEXT, " +
                "return_notes TEXT, " +
                "status TEXT DEFAULT 'ACTIVE')");

        // Table: settings
        db.execSQL("CREATE TABLE settings (" +
                "key TEXT PRIMARY KEY, " +
                "value TEXT)");

        // Initial settings
        db.execSQL("INSERT INTO settings (key, value) VALUES ('admin_pin', '1234')");
        db.execSQL("INSERT INTO settings (key, value) VALUES ('keep_screen_on', 'true')");
        db.execSQL("INSERT INTO settings (key, value) VALUES ('kiosk_mode', 'true')");

        // Table: administrators
        db.execSQL("CREATE TABLE IF NOT EXISTS administrators (" +
                "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                "name TEXT NOT NULL, " +
                "pin TEXT NOT NULL, " +
                "role TEXT DEFAULT 'Administrador', " +
                "created_at INTEGER)");

        ContentValues adminCv = new ContentValues();
        adminCv.put("name", "Administrador Principal");
        adminCv.put("pin", "1234");
        adminCv.put("role", "Administrador Total");
        adminCv.put("created_at", System.currentTimeMillis());
        db.insert("administrators", null, adminCv);

        // Seed default keys
        seedKeys(db);

        // Seed default workers
        seedWorkers(db);
    }

    private void seedKeys(SQLiteDatabase db) {
        insertInitialKey(db, "CPD / Sala de Servidores", "LL-CPD-01", "Planta 0 - Sala Técnica", "IT / Servidores");
        insertInitialKey(db, "Almacén Central / Stock", "LL-ALM-01", "Nave Principal - Muelle 2", "Almacén");
        insertInitialKey(db, "CPD Telecomunicaciones", "LL-CPD-02", "Torre B - Planta 2", "IT / Servidores");
        insertInitialKey(db, "Cuadro Eléctrico General", "LL-ELEC-01", "Sótano -1 Técnico", "Electricidad");
        insertInitialKey(db, "Sala de Climatización", "LL-CLIM-01", "Azotea / Cubierta", "Mantenimiento");
        insertInitialKey(db, "Archivo Confidencial", "LL-ARCH-01", "Edificio Central P1", "Administración");
        insertInitialKey(db, "Furgoneta Empresa (0482-KRT)", "LL-VEH-01", "Parking Exterior Plaza 12", "Vehículos");
        insertInitialKey(db, "Cuarto Limpieza y Químicos", "LL-LIMP-01", "Pasillo Lateral Servicios", "Servicios");
    }

    private void insertInitialKey(SQLiteDatabase db, String name, String code, String loc, String cat) {
        ContentValues cv = new ContentValues();
        cv.put("name", name);
        cv.put("code", code);
        cv.put("location", loc);
        cv.put("category", cat);
        cv.put("status", "AVAILABLE");
        cv.put("is_active", 1);
        db.insert("keys", null, cv);
    }

    private void seedWorkers(SQLiteDatabase db) {
        String dept = "Técnico Informático";
        insertInitialWorker(db, "José Alejandro Perea García", "", dept);
        insertInitialWorker(db, "Alejandro Pérez Soto", "", dept);
        insertInitialWorker(db, "Manuel Gonzalez Murcia", "", dept);
        insertInitialWorker(db, "Antonio José Caba Romero", "", dept);
        insertInitialWorker(db, "Andrés Galiano Sánchez", "", dept);
        insertInitialWorker(db, "Juan Pedro Zapata Amador", "", dept);
        insertInitialWorker(db, "Manuel Gil Navas", "", dept);
        insertInitialWorker(db, "Abraham Cartes Moya", "", dept);
        insertInitialWorker(db, "Sergio Marchal Tello", "", dept);
        insertInitialWorker(db, "Francisco Ruedas Torvisco", "", dept);
        insertInitialWorker(db, "Pablo Alvarez Zambruno", "", dept);
        insertInitialWorker(db, "Miguel Jorge Toledo Rengel", "", dept);
        insertInitialWorker(db, "Damián Ditaranto Davila", "", dept);
        insertInitialWorker(db, "Enrique Velazquez Rubio", "", dept);
        insertInitialWorker(db, "Alejandro Cuesta Gomez", "", dept);
        insertInitialWorker(db, "Juan Manuel Roman Mateo", "", dept);
        insertInitialWorker(db, "Rafael Ayuso Molina", "", dept);
        insertInitialWorker(db, "Francisco de Borja Barrero Ramos", "", dept);
        insertInitialWorker(db, "Jose Lora Vela", "", dept);
        insertInitialWorker(db, "Victoria Luisa Abril Gonzalez", "", dept);
        insertInitialWorker(db, "Carlos Sanchez Rodriguez", "", dept);
        insertInitialWorker(db, "Daniel Gamboa Garcia", "", dept);
        insertInitialWorker(db, "Claudia Cabello Vargas", "", dept);
        insertInitialWorker(db, "Antonio Gomez Camarena", "", dept);
        insertInitialWorker(db, "Pablo Escalante Sanchez", "", dept);
        insertInitialWorker(db, "Antonio Bueno Jimeno", "", dept);
        insertInitialWorker(db, "Alberto Velazquez Muñoz", "", dept);
        insertInitialWorker(db, "Juan Jose Garcia Martinez", "", dept);
        insertInitialWorker(db, "Sergio Valdés Morales", "", dept);
        insertInitialWorker(db, "Jose Alfonso Panadero Estudillo", "", dept);
        insertInitialWorker(db, "Francisco Javier Pariente Budia", "", dept);
        insertInitialWorker(db, "Mamiko Ito", "", dept);
        insertInitialWorker(db, "Jorge Rodríguez Rivas", "", dept);
    }

    private void insertInitialWorker(SQLiteDatabase db, String name, String dni, String dept) {
        ContentValues cv = new ContentValues();
        cv.put("name", name);
        cv.put("dni", dni);
        cv.put("department", dept);
        cv.put("pin", "1234");
        cv.put("is_active", 1);
        db.insert("workers", null, cv);
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        if (oldVersion < 2) {
            db.execSQL("CREATE TABLE IF NOT EXISTS administrators (" +
                    "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                    "name TEXT NOT NULL, " +
                    "pin TEXT NOT NULL, " +
                    "role TEXT DEFAULT 'Administrador', " +
                    "created_at INTEGER)");

            String currentPin = "1234";
            Cursor c = db.rawQuery("SELECT value FROM settings WHERE key = 'admin_pin'", null);
            if (c.moveToFirst()) {
                String val = c.getString(0);
                if (val != null && !val.trim().isEmpty()) currentPin = val.trim();
            }
            c.close();

            ContentValues cv = new ContentValues();
            cv.put("name", "Administrador Principal");
            cv.put("pin", currentPin);
            cv.put("role", "Administrador Total");
            cv.put("created_at", System.currentTimeMillis());
            db.insert("administrators", null, cv);
        }
        if (oldVersion < 3) {
            try {
                db.execSQL("CREATE TABLE IF NOT EXISTS administrators_temp (" +
                        "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                        "name TEXT NOT NULL, " +
                        "pin TEXT NOT NULL, " +
                        "role TEXT DEFAULT 'Administrador', " +
                        "created_at INTEGER)");
                db.execSQL("INSERT OR IGNORE INTO administrators_temp (id, name, pin, role, created_at) " +
                        "SELECT id, name, pin, role, created_at FROM administrators");
                db.execSQL("DROP TABLE IF EXISTS administrators");
                db.execSQL("ALTER TABLE administrators_temp RENAME TO administrators");
            } catch (Exception ignored) {}
        }
        if (oldVersion < 4) {
            try {
                db.execSQL("DELETE FROM workers WHERE name IN ('Carlos Ruiz', 'Laura Martín', 'Miguel Ángel Sanz', 'Ana Gómez', 'Javier Ortega')");
                seedWorkers(db);
            } catch (Exception ignored) {}
        }
        if (oldVersion < 5) {
            try {
                db.execSQL("ALTER TABLE workers ADD COLUMN pin TEXT DEFAULT '1234'");
            } catch (Exception ignored) {}
            try {
                db.execSQL("UPDATE workers SET pin = '1234' WHERE pin IS NULL OR pin = ''");
            } catch (Exception ignored) {}
        }
    }

    // Helper: Cursor to JSON Array
    public static JSONArray cursorToJson(Cursor cursor) {
        JSONArray jsonArray = new JSONArray();
        if (cursor == null) return jsonArray;
        try {
            while (cursor.moveToNext()) {
                JSONObject row = new JSONObject();
                int totalColumns = cursor.getColumnCount();
                for (int i = 0; i < totalColumns; i++) {
                    String colName = cursor.getColumnName(i);
                    switch (cursor.getType(i)) {
                        case Cursor.FIELD_TYPE_INTEGER:
                            row.put(colName, cursor.getLong(i));
                            break;
                        case Cursor.FIELD_TYPE_FLOAT:
                            row.put(colName, cursor.getDouble(i));
                            break;
                        case Cursor.FIELD_TYPE_STRING:
                            row.put(colName, cursor.getString(i));
                            break;
                        case Cursor.FIELD_TYPE_NULL:
                            row.put(colName, JSONObject.NULL);
                            break;
                        default:
                            row.put(colName, cursor.getString(i));
                            break;
                    }
                }
                jsonArray.put(row);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return jsonArray;
    }
}
