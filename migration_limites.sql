-- Migración: agrega límites por categoría, ingresos "extra" y deduplicación de importaciones.
-- Ejecutar UNA VEZ contra la base de datos remota ya creada:
--   wrangler d1 execute libro_ahorro_db --file=./migration_limites.sql --remote

ALTER TABLE perfil ADD COLUMN regla_ingresos_extra TEXT;
ALTER TABLE movimientos ADD COLUMN extra INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_dedupe ON movimientos(fecha, monto, descripcion);
CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_ahorro_dedupe ON movimientos_ahorro(fecha, monto, cuenta_id, descripcion);

CREATE TABLE IF NOT EXISTS limites (
  categoria TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('maximo','minimo')),
  porcentaje REAL NOT NULL,
  regla TEXT
);
