// GET /api/ahorros -> { cuentas: [...], movimientos: [...] }

export async function onRequestGet(context) {
  const { env } = context;
  const cuentasRes = await env.DB.prepare("SELECT * FROM cuentas_ahorro").all();
  const movsRes = await env.DB.prepare("SELECT * FROM movimientos_ahorro ORDER BY fecha DESC").all();

  const cuentas = cuentasRes.results.map((c) => ({ id: c.id, nombre: c.nombre, saldo: c.saldo }));
  const movimientos = movsRes.results.map((m) => ({
    id: m.id,
    cuentaId: m.cuenta_id,
    tipo: m.tipo,
    monto: m.monto,
    motivo: m.motivo,
    fecha: m.fecha
  }));

  return Response.json({ cuentas, movimientos });
}
