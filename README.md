# 💈 BarberApp

Aplicación móvil para reservar citas en una barbería, hecha con Expo y React Native. Usa Supabase como backend y Formspree para enviar avisos por correo.

## Funcionalidades

- **Cuenta:** inicio de sesión y registro con correo y contraseña. Al registrarse se piden también el nombre completo y el teléfono.
- **Roles:** cliente (`client`), barbero (`barber`) y administrador (`admin`).
- **Inicio:** saludo al usuario y catálogo de servicios con precio, duración y descripción.
- **Reserva de cita:** se elige un servicio, un barbero, un día de los próximos 7 y una hora entre las 10:00 y las 18:00.
  - Los horarios ya ocupados y las horas pasadas aparecen deshabilitados.
  - La cita se guarda en Supabase.
  - Después se envía un aviso a la barbería a través de Formspree. Si el aviso falla, la cita queda guardada igualmente.
- **Citas:** la lista se actualiza en tiempo real.
  - El cliente ve sus citas y puede cancelarlas.
  - El barbero y el administrador ven todas las citas de la barbería y pueden confirmarlas o cancelarlas.

## Tecnologías

- [Expo](https://expo.dev) SDK 57 con [Expo Router](https://docs.expo.dev/router/introduction/), que define la navegación a partir de los archivos de `src/app/`.
- React Native 0.86 y React 19.2.
- TypeScript.
- [Supabase](https://supabase.com) (`@supabase/supabase-js`), usado para:
  - la autenticación,
  - la base de datos PostgreSQL con RLS (*Row Level Security*),
  - el tiempo real.
- AsyncStorage, para mantener la sesión iniciada.
- [Formspree](https://formspree.io), una API remota que envía la notificación por correo de cada nueva cita.
- [EAS Build](https://docs.expo.dev/build/introduction/), para generar el APK de Android.
- GitHub Actions, como integración continua: comprueba los tipos de TypeScript en cada push o pull request a `main`.

## Estructura

```
docs/
  barbershop_backend.sql  Script de la base de datos de Supabase
src/
  app/            Pantallas (rutas de Expo Router)
    _layout.tsx   Navegación y redirección a /login si no hay sesión
    index.tsx     Inicio y catálogo de servicios
    login.tsx     Inicio de sesión y registro
    book.tsx      Reserva de cita
    appointments.tsx  Lista de citas
  lib/            Cliente de Supabase, autenticación, cliente HTTP, Formspree, tipos y estilos
```

## Requisitos

- [Node.js](https://nodejs.org) 22, la versión que usa la CI, y npm.
- Para probar la app, una de estas opciones:
  - un teléfono Android con [Expo Go](https://expo.dev/go),
  - un emulador de Android.
- Un proyecto de Supabase con las tablas `profiles`, `services`, `barbers` y `appointments`, y la función RPC `get_booked_slots`. El script SQL para crear las tablas, funciones, políticas RLS y datos de ejemplo está en [`docs/barbershop_backend.sql`](docs/barbershop_backend.sql). Se ejecuta completo en el SQL Editor de Supabase.
- Un formulario de Formspree.
- Para generar el APK: una cuenta de [Expo](https://expo.dev) con acceso al proyecto de EAS.

## Instalación

1. Clona el repositorio e instala las dependencias:

   ```bash
   git clone https://github.com/VixManDou/barberapp.git
   cd barberapp
   npm install
   ```

2. Copia el archivo de ejemplo de variables de entorno:

   ```bash
   cp .env.example .env        # macOS / Linux / Git Bash
   copy .env.example .env      # Windows (cmd)
   ```

3. Edita `.env` y pon tus valores en cada línea:

   | Línea | Variable | Qué va |
   |---|---|---|
   | 1 | `EXPO_PUBLIC_SUPABASE_URL` | La URL de tu proyecto de Supabase (`https://<tu-proyecto>.supabase.co`). |
   | 2 | `EXPO_PUBLIC_SUPABASE_KEY` | La clave **publishable** de Supabase (empieza por `sb_publishable_`). |
   | 3 | `EXPO_PUBLIC_FORMSPREE_URL` | La URL de tu formulario de Formspree (`https://formspree.io/f/<id-del-formulario>`). |

   > ⚠️ Las variables que empiezan por `EXPO_PUBLIC_` se incluyen dentro de la app, así que cualquiera que tenga la app puede verlas. Usa solo la clave *publishable*. **Nunca** pongas la clave `service_role` ni una clave secreta (`sb_secret_...`).
   > El archivo `.env` está en `.gitignore` y no se sube al repositorio.

## Ejecución

```bash
npx expo start            # servidor de desarrollo: escanea el QR con Expo Go
npx expo start --tunnel   # modo túnel (usa @expo/ngrok), si el teléfono no está en la misma red
npm run android           # abre la app en un emulador o dispositivo Android
```

Comprobaciones antes de subir cambios:

```bash
npm run lint              # ESLint (expo lint)
npx tsc --noEmit          # verificación de tipos (la misma que ejecuta la CI)
```

## Generar el APK con EAS

El proyecto ya está enlazado con EAS: `app.json` tiene `extra.eas.projectId` y su `owner`. El paquete de Android es `com.vixmandou.barberapp`.

En `eas.json`, el perfil `preview` está configurado así:
- genera un **APK** (`"buildType": "apk"`);
- usa distribución interna (`"distribution": "internal"`);
- toma las variables del entorno `preview` de EAS (`"environment": "preview"`).

1. Inicia sesión en Expo:

   ```bash
   npx eas-cli@latest login
   ```

2. Registra las variables en EAS. Solo hay que hacerlo una vez. El archivo `.env` no se sube a EAS porque está en `.gitignore`, así que las tres variables deben existir en el entorno `preview`:

   ```bash
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_URL --value "<valor>"
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_SUPABASE_KEY --value "<valor>"
   npx eas-cli@latest env:set --environment preview --visibility plaintext --name EXPO_PUBLIC_FORMSPREE_URL --value "<valor>"
   npx eas-cli@latest env:list --environment preview   # comprobar
   ```

3. Lanza la compilación:

   ```bash
   npx eas-cli@latest build --profile preview --platform android
   ```

   La primera vez, EAS pregunta si debe generar un keystore de Android. Responde que sí. EAS guarda el keystore en su servidor.

4. Cuando termine, EAS muestra un enlace y un código QR para descargar el `.apk` e instalarlo en el teléfono.

> La versión de la app se toma de `app.json` (`"appVersionSource": "local"` en `eas.json`). Antes de cada nueva versión, sube `expo.version` y `expo.android.versionCode`.

> Si haces un fork y usas tu propia cuenta de Expo, borra `owner` y `extra.eas.projectId` de `app.json` y ejecuta `npx eas-cli@latest init` para crear tu propio proyecto de EAS.
