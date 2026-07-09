-- Continuación de la migración: las columnas ya se agregaron en el intento anterior.
-- Esto solo aplica lo que falta: el índice de deduplicación de ahorro (corregido) y la tabla de límites.
-- Ejecutar con:
--   wrangler d1 execute libro_ahorro_db --file=./migration_limites_continuar.sql --remote

CREATE UNIQUE INDEX IF NOT EXISTS idx_movimientos_ahorro_dedupe ON movimientos_ahorro(fecha, monto, cuenta_id, motivo);

CREATE TABLE IF NOT EXISTS limites (
  categoria TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('maximo','minimo')),
  porcentaje REAL NOT NULL,
  regla TEXT
);
