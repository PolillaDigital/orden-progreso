// Worker único: sirve el frontend estático (carpeta public/) y la API bajo /api/*.
// Este es el formato nuevo de Cloudflare (Workers con Static Assets),
// que reemplazó al antiguo modelo de "Pages Functions" (carpeta functions/).

function json(data, init) {
  return Response.json(data, init);
}

function error(message, status) {
  return Response.json({ error: message }, { status: status || 400 });
}

// ---------- PERFIL ----------
async function getPerfil(env) {
  const row = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  if (!row) return json(null);
  return json({
    ingresoMensual: row.ingreso_mensual,
    metaAhorro: row.meta_ahorro,
    categoriasGasto: JSON.parse(row.categorias_gasto),
    categoriasIngreso: JSON.parse(row.categorias_ingreso),
    notifNotifiedMonth: row.notif_notified_month
  });
}

async function postPerfil(request, env) {
  const body = await request.json();
  const ingresoMensual = Number(body.ingresoMensual) || 0;
  const metaAhorro = Number(body.metaAhorro) || 0;
  const categoriasGasto = JSON.stringify(body.categoriasGasto || []);
  const categoriasIngreso = JSON.stringify(body.categoriasIngreso || []);
  const notifNotifiedMonth = body.notifNotifiedMonth || null;

  await env.DB.prepare(
    `INSERT INTO perfil (id, ingreso_mensual, meta_ahorro, categorias_gasto, categorias_ingreso, notif_notified_month)
     VALUES (1, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ingreso_mensual = excluded.ingreso_mensual,
       meta_ahorro = excluded.meta_ahorro,
       categorias_gasto = excluded.categorias_gasto,
       categorias_ingreso = excluded.categorias_ingreso,
       notif_notified_month = excluded.notif_notified_month`
  ).bind(ingresoMensual, metaAhorro, categoriasGasto, categoriasIngreso, notifNotifiedMonth).run();

  return json({ ok: true });
}

// ---------- MOVIMIENTOS ----------
async function getMovimientos(env) {
  const { results } = await env.DB.prepare("SELECT * FROM movimientos ORDER BY fecha DESC").all();
  return json(results.map((r) => ({
    id: r.id, tipo: r.tipo, monto: r.monto, categoria: r.categoria,
    descripcion: r.descripcion, fecha: r.fecha
  })));
}

async function postMovimiento(request, env) {
  const body = await request.json();
  if (!body.id || !body.tipo || !body.monto || !body.categoria || !body.fecha) {
    return error("Faltan campos obligatorios");
  }
  await env.DB.prepare(
    `INSERT INTO movimientos (id, tipo, monto, categoria, descripcion, fecha) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(body.id, body.tipo, Number(body.monto), body.categoria, body.descripcion || "", body.fecha).run();
  return json({ ok: true });
}

async function deleteMovimiento(env, id) {
  await env.DB.prepare("DELETE FROM movimientos WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

// ---------- AHORROS ----------
async function getAhorros(env) {
  const cuentasRes = await env.DB.prepare("SELECT * FROM cuentas_ahorro").all();
  const movsRes = await env.DB.prepare("SELECT * FROM movimientos_ahorro ORDER BY fecha DESC").all();
  return json({
    cuentas: cuentasRes.results.map((c) => ({ id: c.id, nombre: c.nombre, saldo: c.saldo })),
    movimientos: movsRes.results.map((m) => ({
      id: m.id, cuentaId: m.cuenta_id, tipo: m.tipo, monto: m.monto, motivo: m.motivo, fecha: m.fecha
    }))
  });
}

async function postAhorroMovimiento(request, env) {
  const body = await request.json();
  const { id, cuentaId, tipo, monto, motivo, fecha } = body;

  if (!id || !cuentaId || !tipo || !monto || !fecha) return error("Faltan campos obligatorios");
  if (tipo !== "deposito" && tipo !== "retiro") return error("Tipo inválido");

  const cuenta = await env.DB.prepare("SELECT * FROM cuentas_ahorro WHERE id = ?").bind(cuentaId).first();
  if (!cuenta) return error("Cuenta no encontrada", 404);

  const montoNum = Number(monto);
  if (tipo === "retiro" && montoNum > cuenta.saldo) return error("Fondos insuficientes en esa cuenta");

  const nuevoSaldo = tipo === "deposito" ? cuenta.saldo + montoNum : cuenta.saldo - montoNum;

  await env.DB.batch([
    env.DB.prepare("UPDATE cuentas_ahorro SET saldo = ? WHERE id = ?").bind(nuevoSaldo, cuentaId),
    env.DB.prepare(
      "INSERT INTO movimientos_ahorro (id, cuenta_id, tipo, monto, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, cuentaId, tipo, montoNum, motivo || "", fecha)
  ]);

  return json({
    cuenta: { id: cuenta.id, nombre: cuenta.nombre, saldo: nuevoSaldo },
    movimiento: { id, cuentaId, tipo, monto: montoNum, motivo: motivo || "", fecha }
  });
}

// ---------- PRESTAMOS ----------
async function getPrestamos(env) {
  const { results } = await env.DB.prepare("SELECT * FROM prestamos ORDER BY fecha DESC").all();
  return json(results.map((p) => ({
    id: p.id, persona: p.persona, monto: p.monto, fecha: p.fecha, nota: p.nota,
    estado: p.estado, montoDevuelto: p.monto_devuelto
  })));
}

async function postPrestamo(request, env) {
  const body = await request.json();
  if (!body.id || !body.persona || !body.monto || !body.fecha) return error("Faltan campos obligatorios");
  await env.DB.prepare(
    `INSERT INTO prestamos (id, persona, monto, fecha, nota, estado, monto_devuelto) VALUES (?, ?, ?, ?, ?, 'pendiente', 0)`
  ).bind(body.id, body.persona, Number(body.monto), body.fecha, body.nota || "").run();
  return json({ ok: true });
}

async function patchPrestamo(request, env, id) {
  const body = await request.json();
  const prestamo = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(id).first();
  if (!prestamo) return error("Préstamo no encontrado", 404);

  if (body.accion === "devuelto") {
    await env.DB.prepare("UPDATE prestamos SET estado = 'devuelto', monto_devuelto = monto WHERE id = ?").bind(id).run();
  } else if (body.accion === "abono") {
    const abono = Number(body.monto);
    const restante = prestamo.monto - prestamo.monto_devuelto;
    if (!abono || abono <= 0 || abono > restante) return error("Monto de abono inválido");
    const nuevoMontoDevuelto = prestamo.monto_devuelto + abono;
    const nuevoEstado = nuevoMontoDevuelto >= prestamo.monto ? "devuelto" : "parcial";
    await env.DB.prepare("UPDATE prestamos SET estado = ?, monto_devuelto = ? WHERE id = ?")
      .bind(nuevoEstado, nuevoMontoDevuelto, id).run();
  } else {
    return error("Acción inválida");
  }

  const actualizado = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(id).first();
  return json({
    id: actualizado.id, persona: actualizado.persona, monto: actualizado.monto, fecha: actualizado.fecha,
    nota: actualizado.nota, estado: actualizado.estado, montoDevuelto: actualizado.monto_devuelto
  });
}

// ---------- ROUTER ----------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    try {
      if (pathname === "/api/perfil") {
        if (method === "GET") return await getPerfil(env);
        if (method === "POST") return await postPerfil(request, env);
      }

      if (pathname === "/api/movimientos") {
        if (method === "GET") return await getMovimientos(env);
        if (method === "POST") return await postMovimiento(request, env);
      }
      let m = pathname.match(/^\/api\/movimientos\/([^/]+)$/);
      if (m && method === "DELETE") return await deleteMovimiento(env, m[1]);

      if (pathname === "/api/ahorros" && method === "GET") return await getAhorros(env);
      if (pathname === "/api/ahorros/movimiento" && method === "POST") return await postAhorroMovimiento(request, env);

      if (pathname === "/api/prestamos") {
        if (method === "GET") return await getPrestamos(env);
        if (method === "POST") return await postPrestamo(request, env);
      }
      m = pathname.match(/^\/api\/prestamos\/([^/]+)$/);
      if (m && method === "PATCH") return await patchPrestamo(request, env, m[1]);

      if (pathname.startsWith("/api/")) return error("Ruta no encontrada", 404);

      // Cualquier otra ruta: que la sirvan los archivos estáticos (público)
      return env.ASSETS.fetch(request);
    } catch (err) {
      return error(err.message || "Error interno", 500);
    }
  }
};
