# Panel de Control de Llaves (KeyControl Pro)
Aplicación Android profesional diseñada para quioscos y tablets montadas en pared (compatible con Android 8.0+ / EMUI 8 / Oreo).

---

## 📱 Archivo APK listo para instalar

El APK firmado y optimizado se encuentra compilado en la raíz de este proyecto:
- **`PanelLlaves_Release_Android8.apk`** (4.6 MB, Versión Release firmada)
- **`PanelLlaves_Debug_Android8.apk`** (5.6 MB, Versión Debug)

### 📲 Cómo instalarlo en tu tablet Huawei (Android 8 / EMUI 8)
1. Copia el archivo `PanelLlaves_Release_Android8.apk` a la tablet (mediante cable USB, tarjeta microSD, red local o Bluetooth).
2. En la tablet Huawei, abre la app **Archivos** y pulsa sobre el APK.
3. Si el sistema te lo solicita, activa **"Permitir la instalación de aplicaciones de orígenes desconocidos"**.
4. Pulsa **Instalar** y ¡listo!

---

## 🔑 Características Principales

### 1. Panel Visual de Llaves (Grid Táctil)
- **Diseño Kiosk Industrial**: Interfaz oscura de alto contraste (*Glassmorphism*), perfectamente legible a distancia.
- **Botones táctiles grandes**: Diseñados para pulsación rápida con el dedo.
- **Estados en tiempo real**:
  - 🟢 **DISPONIBLE**: Indicador verde pulsante. Botón táctil grande `RETIRAR LLAVE`.
  - 🔴 **EN USO**: Indicador rojo/ámbar. Muestra quién la tiene, motivo, hora y **contador en vivo** del tiempo transcurrido (ej: *Hace 1h 24m*). Botón táctil `DEVOLVER LLAVE`.
- **Filtros rápidos y buscador**: Filtro por categorías (IT/CPD, Almacén, Mantenimiento, Vehículos...) o búsqueda en vivo por texto.

### 2. Flujo de Retirada con Firma Digital en Pantalla
- Selección rápida de trabajadores habituales con 1 toque o entrada manual (Nombre, DNI, Departamento).
- Selección de motivo de acceso mediante chips rápidos (*Mantenimiento preventivo, Incidencia CPD, Inventario, Proveedor externo...*).
- **Firma Digital Táctil obligatoria**: Lienzo de firma en pantalla para máxima trazabilidad y responsabilidad legal.

### 3. Flujo de Devolución
- Muestra el resumen completo del préstamo inicial (hora exacta, tiempo transcurrido, responsable).
- Campo para observaciones al devolver (ej: *"Puerta asegurada y luces apagadas"*).
- Firma opcional de retorno y cambio inmediato a estado *DISPONIBLE*.

### 4. Historial Completo y Justificantes
- Registro cronológico inmutable de todos los movimientos.
- Visualización del **Justificante de Auditoría** individual con la firma digital capturada en pantalla.
- **Exportación CSV**: Botón para exportar todos los registros a archivo CSV compatible con Microsoft Excel.

### 5. Panel de Administración y Modo Quiosco
- **Protección por PIN** (PIN por defecto: **`1234`**, configurable).
- **Gestión de Llaves**: Añadir nuevas llaves, editar código, sala o eliminarlas.
- **Gestión de Personal**: Pre-registrar empleados frecuentes para retirada rápida.
- **Ajustes de Quiosco**:
  - `WakeLock`: Mantiene la pantalla encendida de forma continua mientras esté enchufada.
  - `Modo Inmersivo (Quiosco)`: Oculta la barra de navegación y barra de estado de Android para que los operarios no salgan de la aplicación.
  - Cambio de PIN de seguridad.

---

## 🛠️ Especificaciones Técnicas
- **Min SDK**: 26 (Android 8.0 Oreo)
- **Target SDK**: 34 (Android 14)
- **Base de datos**: SQLite nativo en el dispositivo (`key_control.db`), 100% offline (no requiere internet ni servidor externo).
- **Firma digital**: Captura en Canvas de alta resolución y guardado local en base64.
- **Compilador**: Gradle 8.5 / AGP 8.2.2 / JDK 17.
