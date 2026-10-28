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
    private static final int DATABASE_VERSION = 8;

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

        // Seed real coordinators as administrators
        insertInitialAdmin(db, "José Alejandro Perea García", "1234", "Jefe de Proyecto");
        insertInitialAdmin(db, "Alejandro Pérez Soto", "1234", "Coordinador Soporte");
        insertInitialAdmin(db, "Manuel Gonzalez Murcia", "1234", "Coordinador Soporte");

        // Seed default keys
        seedKeys(db);

        // Seed default workers
        seedWorkers(db);
    }

    public void insertInitialAdmin(SQLiteDatabase db, String name, String pin, String role) {
        Cursor c = db.rawQuery("SELECT id FROM administrators WHERE name = ?", new String[]{name});
        boolean exists = c != null && c.moveToFirst();
        if (c != null) c.close();
        if (!exists) {
            ContentValues cv = new ContentValues();
            cv.put("name", name);
            cv.put("pin", pin);
            cv.put("role", role);
            cv.put("created_at", System.currentTimeMillis());
            db.insert("administrators", null, cv);
        }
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
        db.insertWithOnConflict("keys", null, cv, SQLiteDatabase.CONFLICT_IGNORE);
    }

    private void seedWorkers(SQLiteDatabase db) {
        insertInitialWorker(db, "José Alejandro Perea García", "alejandro.perea.ext", "Jefe de Proyecto");
        insertInitialWorker(db, "Alejandro Pérez Soto", "alejandro.perez.soto.ext", "Coordinador Soporte");
        insertInitialWorker(db, "Manuel Gonzalez Murcia", "manuel.gonzalez.murcia.ext", "Coordinador Soporte");
        insertInitialWorker(db, "Antonio José Caba Romero", "antonio.caba.ext", "Técnico de Seguridad");
        insertInitialWorker(db, "Andrés Galiano Sánchez", "andres.galiano.s.ext", "Técnico N2");
        insertInitialWorker(db, "Juan Pedro Zapata Amador", "jpedro.zapata.ext", "Técnico N2");
        insertInitialWorker(db, "Manuel Gil Navas", "manuel.gil.navas.ext", "Técnico N2");
        insertInitialWorker(db, "Abraham Cartes Moya", "abraham.cartes.ext", "Técnico N2");
        insertInitialWorker(db, "Sergio Marchal Tello", "sergio.marchal.tello.ext", "Técnico N2");
        insertInitialWorker(db, "Francisco Ruedas Torvisco", "francisco.ruedas.torvisco.ext", "Técnico N2");
        insertInitialWorker(db, "Pablo Alvarez Zambruno", "pablo.alvarez.z.ext", "Técnico N2");
        insertInitialWorker(db, "Miguel Jorge Toledo Rengel", "miguel.toledo.rengel.ext", "Técnico N1");
        insertInitialWorker(db, "Damián Ditaranto Davila", "damian.ditaranto.d.ext", "Técnico N1");
        insertInitialWorker(db, "Enrique Velazquez Rubio", "enrique.velazquez.r.ext", "Técnico N1");
        insertInitialWorker(db, "Alejandro Cuesta Gomez", "alejandro.cuesta.ext", "Técnico N1");
        insertInitialWorker(db, "Juan Manuel Roman Mateo", "juanmanuel.roman.ext", "Técnico N1");
        insertInitialWorker(db, "Rafael Ayuso Molina", "rafael.ayuso.m.ext", "Técnico N1");
        insertInitialWorker(db, "Francisco de Borja Barrero Ramos", "francisco.barrero.ext", "Técnico N1");
        insertInitialWorker(db, "Jose Lora Vela", "jose.lora.vela.ext", "Técnico N1");
        insertInitialWorker(db, "Victoria Luisa Abril Gonzalez", "victorial.abril.ext", "Técnico N1");
        insertInitialWorker(db, "Carlos Sanchez Rodriguez", "carlos.sanchez.ro.ext", "Técnico N1");
        insertInitialWorker(db, "Daniel Gamboa Garcia", "daniel.gamboa.g.ext", "Técnico N1");
        insertInitialWorker(db, "Claudia Cabello Vargas", "claudia.cabello.ext", "Técnico N1");
        insertInitialWorker(db, "Antonio Gomez Camarena", "antonio.gomez.c.ext", "Técnico N1");
        insertInitialWorker(db, "Pablo Escalante Sanchez", "pablo.escalante.s.ext", "Técnico N1");
        insertInitialWorker(db, "Antonio Bueno Jimeno", "antonio.bueno.ext", "Técnico N1");
        insertInitialWorker(db, "Alberto Velazquez Muñoz", "alberto.velazquez.ext", "Técnico N1");
        insertInitialWorker(db, "Juan Jose Garcia Martinez", "juanj.garcia.m.ext", "Técnico N1");
        insertInitialWorker(db, "Sergio Valdés Morales", "sergio.valdes.ext", "Técnico N1");
        insertInitialWorker(db, "Jose Alfonso Panadero Estudillo", "josea.panadero.ext", "Técnico N1");
        insertInitialWorker(db, "Francisco Javier Pariente Budia", "", "Técnico N1");
        insertInitialWorker(db, "Mamiko Ito", "mamiko.ito.ext", "Técnico CAU");
        insertInitialWorker(db, "Jorge Rodríguez Rivas", "jorge.rodriguez.r.ext", "Técnico CAU");
    }

    private void insertInitialWorker(SQLiteDatabase db, String name, String dni, String dept) {
        Cursor c = db.rawQuery("SELECT id FROM workers WHERE name = ?", new String[]{name});
        boolean exists = c != null && c.moveToFirst();
        if (c != null) c.close();
        if (!exists) {
            ContentValues cv = new ContentValues();
            cv.put("name", name);
            cv.put("dni", dni);
            cv.put("department", dept);
            cv.put("pin", "1234");
            cv.put("is_active", 1);
            db.insert("workers", null, cv);
        }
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
        if (oldVersion < 6) {
            try {
                Cursor cKeys = db.rawQuery("SELECT COUNT(*) FROM keys WHERE is_active = 1", null);
                if (cKeys.moveToFirst() && cKeys.getInt(0) == 0) seedKeys(db);
                cKeys.close();
                Cursor cWorkers = db.rawQuery("SELECT COUNT(*) FROM workers WHERE is_active = 1", null);
                if (cWorkers.moveToFirst() && cWorkers.getInt(0) < 30) seedWorkers(db);
                cWorkers.close();
            } catch (Exception ignored) {}
        }
        if (oldVersion < 7) {
            try {
                // Delete any old sample/test workers
                db.execSQL("DELETE FROM workers WHERE name IN ('Carlos Ruiz', 'Laura Martín', 'Miguel Ángel Sanz', 'Ana Gómez', 'Javier Ortega')");
                
                // Update and insert all 33 real technicians with their actual profile and LDAP
                seedWorkers(db);
                
                // Delete sample administrator Roberto Sánchez and setup real coordinators
                db.execSQL("DELETE FROM administrators WHERE name = 'Roberto Sánchez'");
                
                // Ensure real project supervisors exist in administrators table
                String[] admins = new String[]{
                    "José Alejandro Perea García:Jefe de Proyecto",
                    "Alejandro Pérez Soto:Coordinador Soporte",
                    "Manuel Gonzalez Murcia:Coordinador Soporte"
                };
                for (String adm : admins) {
                    String[] parts = adm.split(":");
                    String aName = parts[0];
                    String aRole = parts[1];
                    Cursor cAdm = db.rawQuery("SELECT id FROM administrators WHERE name = ?", new String[]{aName});
                    if (!cAdm.moveToFirst()) {
                        ContentValues aCv = new ContentValues();
                        aCv.put("name", aName);
                        aCv.put("pin", "1234");
                        aCv.put("role", aRole);
                        aCv.put("created_at", System.currentTimeMillis());
                        db.insert("administrators", null, aCv);
                    }
                    cAdm.close();
                }

                // Ensure all 8 building keys exist
                seedKeys(db);
            } catch (Exception ignored) {}
        }
        if (oldVersion < 8) {
            syncDefaultData(db);
        }
    }

    public void syncDefaultData(SQLiteDatabase db) {
        try {
            db.execSQL("DELETE FROM administrators WHERE name IN ('Administrador Principal', 'Roberto Sánchez')");
            insertInitialAdmin(db, "José Alejandro Perea García", "1234", "Jefe de Proyecto");
            insertInitialAdmin(db, "Alejandro Pérez Soto", "1234", "Coordinador Soporte");
            insertInitialAdmin(db, "Manuel Gonzalez Murcia", "1234", "Coordinador Soporte");
            seedWorkers(db);
            seedKeys(db);
        } catch (Exception ignored) {}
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
