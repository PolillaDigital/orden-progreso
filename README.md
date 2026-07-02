# Libro de Ahorro

App personal de control de gastos y ahorro, en pesos chilenos. Frontend estático + API serverless en Cloudflare Pages Functions + base de datos Cloudflare D1 (SQLite).

## Estructura del proyecto

```
public/index.html        → frontend (única página, sin build)
functions/api/…          → funciones serverless (la API)
schema.sql                → esquema de la base de datos
wrangler.toml              → configuración de Cloudflare
```

## 1. Subir el proyecto a GitHub

```bash
cd libro-ahorro
git init
git add .
git commit -m "Primera versión del Libro de Ahorro"
gh repo create libro-ahorro --private --source=. --push
```
(Si no tienes `gh`, crea el repo manualmente en github.com y sigue las instrucciones de "push an existing repository".)

## 2. Crear la base de datos en Cloudflare

Necesitas una cuenta de Cloudflare (gratuita) y Node.js instalado.

```bash
npm install -g wrangler
wrangler login

wrangler d1 create libro_ahorro_db
```

Este comando te entrega un `database_id`. Cópialo y pégalo en `wrangler.toml`, reemplazando `REEMPLAZA_ESTO_CON_TU_DATABASE_ID`.

Luego aplica el esquema:

```bash
wrangler d1 execute libro_ahorro_db --file=./schema.sql --remote
```

## 3. Conectar el repo a Cloudflare Pages

1. Ve a el dashboard de Cloudflare → **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
2. Elige el repo `libro-ahorro`.
3. En la configuración de build:
   - **Build command**: (déjalo vacío, no hay build)
   - **Build output directory**: `public`
4. Antes de desplegar (o después, en **Settings → Functions → D1 database bindings**), agrega el binding:
   - **Variable name**: `DB`
   - **D1 database**: `libro_ahorro_db`
5. Guarda y despliega. Cloudflare te da una URL tipo `libro-ahorro.pages.dev`.

Cada vez que hagas `git push`, Cloudflare vuelve a desplegar automáticamente.

### Despliegue manual (alternativa sin GitHub)

```bash
npm install
npm run deploy
```

## 4. Importante: protege tus datos financieros

Esta app **no tiene login**. Si alguien tiene tu URL, puede ver y editar tus datos. Como es información financiera personal, te recomiendo activar **Cloudflare Access** (gratis para uso personal):

1. En el dashboard: **Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Apunta al dominio de tu Pages (`libro-ahorro.pages.dev`).
3. Crea una política que solo te deje entrar a ti (por ejemplo, autenticación con tu correo vía código de un solo uso).

Así la app queda públicamente desplegada pero solo tú puedes abrirla.

## 5. Dominio propio (opcional)

En **Workers & Pages → tu proyecto → Custom domains** puedes conectar un dominio propio si lo tienes agregado a Cloudflare.

## Próximos pasos

Cuando subas tus cartolas bancarias, construiremos un importador (CSV o PDF) que las lea, te proponga categorías automáticamente para cada gasto histórico y los cargue directo a la tabla `movimientos`.
