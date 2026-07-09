-- Esquema de la base de datos "Libro de Ahorro" (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS perfil (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  ingreso_mensual REAL NOT NULL,
  meta_ahorro REAL NOT NULL,
  categorias_gasto TEXT NOT NULL,
  categorias_ingreso TEXT NOT NULL,
  notif_notified_month TEXT,
  regla_ingresos_extra TEXT
);

CREATE TABLE IF NOT EXISTS movimientos (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso','gasto')),
  monto REAL NOT NULL,
  categoria TEXT NOT NULL,
  descripcion TEXT,
  fecha TEXT NOT NULL,
  extra INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_movimientos_fecha ON movimientos(fecha);
CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_dedupe ON movimientos(fecha, monto, descripcion);

CREATE TABLE IF NOT EXISTS cuentas_ahorro (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  saldo REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS movimientos_ahorro (
  id TEXT PRIMARY KEY,
  cuenta_id TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('deposito','retiro')),
  monto REAL NOT NULL,
  motivo TEXT,
  fecha TEXT NOT NULL,
  FOREIGN KEY (cuenta_id) REFERENCES cuentas_ahorro(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_ahorro_dedupe ON movimientos_ahorro(fecha, monto, cuenta_id, descripcion);

CREATE TABLE IF NOT EXISTS prestamos (
  id TEXT PRIMARY KEY,
  persona TEXT NOT NULL,
  monto REAL NOT NULL,
  fecha TEXT NOT NULL,
  nota TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','parcial','devuelto')),
  monto_devuelto REAL NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS limites (
  categoria TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('maximo','minimo')),
  porcentaje REAL NOT NULL,
  regla TEXT
);

-- Cuentas de ahorro por defecto
INSERT OR IGNORE INTO cuentas_ahorro (id, nombre, saldo) VALUES ('fintual', 'Fintual', 0);
INSERT OR IGNORE INTO cuentas_ahorro (id, nombre, saldo) VALUES ('cuenta_ahorro', 'Cuenta de ahorro', 0);

