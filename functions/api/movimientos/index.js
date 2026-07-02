// GET  /api/movimientos  -> lista todos los movimientos
// POST /api/movimientos  -> crea un movimiento nuevo

export async function onRequestGet(context) {
  const { env } = context;
  const { results } = await env.DB.prepare("SELECT * FROM movimientos ORDER BY fecha DESC").all();
  const movimientos = results.map((r) => ({
    id: r.id,
    tipo: r.tipo,
    monto: r.monto,
    categoria: r.categoria,
    descripcion: r.descripcion,
    fecha: r.fecha
  }));
  return Response.json(movimientos);
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();

  if (!body.id || !body.tipo || !body.monto || !body.categoria || !body.fecha) {
    return Response.json({ error: "Faltan campos obligatorios" }, { status: 400 });
  }

  await env.DB.prepare(
    `INSERT INTO movimientos (id, tipo, monto, categoria, descripcion, fecha) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(body.id, body.tipo, Number(body.monto), body.categoria, body.descripcion || "", body.fecha).run();

  return Response.json({ ok: true });
}
