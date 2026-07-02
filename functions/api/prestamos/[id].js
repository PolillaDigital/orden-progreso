// PATCH /api/prestamos/:id -> { accion: 'devuelto' } o { accion: 'abono', monto }

export async function onRequestPatch(context) {
  const { env, request, params } = context;
  const body = await request.json();

  const prestamo = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(params.id).first();
  if (!prestamo) return Response.json({ error: "Préstamo no encontrado" }, { status: 404 });

  if (body.accion === "devuelto") {
    await env.DB.prepare("UPDATE prestamos SET estado = 'devuelto', monto_devuelto = monto WHERE id = ?")
      .bind(params.id).run();
  } else if (body.accion === "abono") {
    const abono = Number(body.monto);
    const restante = prestamo.monto - prestamo.monto_devuelto;
    if (!abono || abono <= 0 || abono > restante) {
      return Response.json({ error: "Monto de abono inválido" }, { status: 400 });
    }
    const nuevoMontoDevuelto = prestamo.monto_devuelto + abono;
    const nuevoEstado = nuevoMontoDevuelto >= prestamo.monto ? "devuelto" : "parcial";
    await env.DB.prepare("UPDATE prestamos SET estado = ?, monto_devuelto = ? WHERE id = ?")
      .bind(nuevoEstado, nuevoMontoDevuelto, params.id).run();
  } else {
    return Response.json({ error: "Acción inválida" }, { status: 400 });
  }

  const actualizado = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(params.id).first();
  return Response.json({
    id: actualizado.id,
    persona: actualizado.persona,
    monto: actualizado.monto,
    fecha: actualizado.fecha,
    nota: actualizado.nota,
    estado: actualizado.estado,
    montoDevuelto: actualizado.monto_devuelto
  });
}
