// GET  /api/prestamos -> lista todos los préstamos
// POST /api/prestamos -> crea un préstamo nuevo

export async function onRequestGet(context) {
  const { env } = context;
  const { results } = await env.DB.prepare("SELECT * FROM prestamos ORDER BY fecha DESC").all();
  const prestamos = results.map((p) => ({
    id: p.id,
    persona: p.persona,
    monto: p.monto,
    fecha: p.fecha,
    nota: p.nota,
    estado: p.estado,
    montoDevuelto: p.monto_devuelto
  }));
  return Response.json(prestamos);
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();

  if (!body.id || !body.persona || !body.monto || !body.fecha) {
    return Response.json({ error: "Faltan campos obligatorios" }, { status: 400 });
  }

  await env.DB.prepare(
    `INSERT INTO prestamos (id, persona, monto, fecha, nota, estado, monto_devuelto)
     VALUES (?, ?, ?, ?, ?, 'pendiente', 0)`
  ).bind(body.id, body.persona, Number(body.monto), body.fecha, body.nota || "").run();

  return Response.json({ ok: true });
}
