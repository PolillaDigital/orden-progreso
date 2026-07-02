// POST /api/ahorros/movimiento -> { id, cuentaId, tipo, monto, motivo, fecha }
// Actualiza el saldo de la cuenta y guarda el movimiento, de forma atómica.

export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();
  const { id, cuentaId, tipo, monto, motivo, fecha } = body;

  if (!id || !cuentaId || !tipo || !monto || !fecha) {
    return Response.json({ error: "Faltan campos obligatorios" }, { status: 400 });
  }
  if (tipo !== "deposito" && tipo !== "retiro") {
    return Response.json({ error: "Tipo inválido" }, { status: 400 });
  }

  const cuenta = await env.DB.prepare("SELECT * FROM cuentas_ahorro WHERE id = ?").bind(cuentaId).first();
  if (!cuenta) return Response.json({ error: "Cuenta no encontrada" }, { status: 404 });

  const montoNum = Number(monto);
  if (tipo === "retiro" && montoNum > cuenta.saldo) {
    return Response.json({ error: "Fondos insuficientes en esa cuenta" }, { status: 400 });
  }

  const nuevoSaldo = tipo === "deposito" ? cuenta.saldo + montoNum : cuenta.saldo - montoNum;

  await env.DB.batch([
    env.DB.prepare("UPDATE cuentas_ahorro SET saldo = ? WHERE id = ?").bind(nuevoSaldo, cuentaId),
    env.DB.prepare(
      "INSERT INTO movimientos_ahorro (id, cuenta_id, tipo, monto, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, cuentaId, tipo, montoNum, motivo || "", fecha)
  ]);

  return Response.json({
    cuenta: { id: cuenta.id, nombre: cuenta.nombre, saldo: nuevoSaldo },
    movimiento: { id, cuentaId, tipo, monto: montoNum, motivo: motivo || "", fecha }
  });
}
