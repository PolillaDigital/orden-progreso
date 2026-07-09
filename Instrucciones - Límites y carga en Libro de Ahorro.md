# Límites de gasto y carga en tu Libro de Ahorro

Basado en tus cartolas reales de enero–junio 2026 (Banco Falabella Cte + Vista, Banco de Chile) y tu Plan Financiero.

## Tu sueldo: $1.250.000 — ese es el techo

| Período | Situación |
|---|---|
| Ene–Feb 2026 | Ilumina Servicios, ~$1.600.000 |
| Mar–May 2026 | Bigbuda $1.000.000 + seguro de cesantía (variable, no aparece en estas cuentas) |
| Desde Jun 2026 | **Bigbuda $1.250.000, sin seguro de cesantía** |

**Regla de ingresos extra:** todo lo que entre sobre $1.250.000 (proyectos, devoluciones, etc.) va directo a ahorro o diversión. Nunca se integra al presupuesto base — así los meses buenos no inflan tu nivel de vida.

**Realidad actual:** gasto promedio $1.980.521/mes = $730.000 sobre tu sueldo nuevo. Se ha financiado con rescates de ahorro y línea de crédito. El presupuesto de abajo es el ajuste a la nueva realidad.

## Límites por categoría (sobre $1.250.000)

El ahorro es un **mínimo** que se aparta el día que llega el sueldo. El resto son **máximos**.

| Categoría | % | Límite mensual | Real actual (prom. ene–jun) | Estado |
|---|---|---|---|---|
| Ahorro (apartar primero) | 10% mín. | $125.000 | $185.000* | irregular |
| Vivienda (arriendo + GGCC + luz/agua/gas) | 40% máx. | $500.000 | $677.881 (54%) | ✗ muy excedido |
| Deudas (crédito BChile + tarjeta Líder) | 24% máx. | $300.000 | $386.135 | ✗ excedido |
| Alimentación (súper + almacén/feria) | 12% máx. | $150.000 | $174.854 | ✗ excedido |
| Distracciones (comer fuera, cine, viajes) | 5% máx. | $62.500 | $24.245** | ✓ |
| Servicios personales (celular, internet, apps) | 2% máx. | $25.000 | $26.796 | ≈ al límite |
| Transporte (bencina + público) | 2% máx. | $25.000 | $23.019 | ✓ |
| Salud (seguros + farmacia) | 2% máx. | $25.000 | $10.569 | ✓ |
| Resto (compras varias, transferencias, efectivo) | 3% máx. | $37.500 | **$657.023** | ✗ la gran fuga |

\* Promedio que mezcla aportes grandes (feb–abr) con rescates (may–jun): el ahorro funciona como caja chica. La meta es que sea intocable.
\** Solo lo identificable como distracción; parte del "Resto" sin clasificar probablemente también lo es.

### Dónde está el problema real

La fuga grande es el **"Resto": ~$657.000/mes** en compras pequeñas de almacén/MercadoPago sin clasificar (~$370.000) y transferencias a personas (~$275.000). Con sueldo de $1.250.000, controlar eso es la diferencia entre cuadrar o endeudarse cada mes.

Prioridades:
1. Registrar en la app cada transferencia a terceros con motivo (o como Préstamo si te lo devolverán).
2. Regla de sobregiro cero: en 6 meses hubo 60+ traspasos automáticos para cubrir sobregiro y $25.912 en intereses.
3. El ahorro ($125.000) sale automático el día del sueldo (revive el PAC Ahorro, que solo apareció en enero).
4. Vivienda: con arriendo $560.000 + GGCC ~$89.000 el 40% ($500.000) es matemáticamente imposible — hoy estás en 54%. Opciones: renegociar o cambiar arriendo al próximo vencimiento del contrato, o aceptar ~54% temporal y compensar dejando "Resto" en $0.
5. Deudas: el crédito BChile ($210.000) es fijo; la palanca es la tarjeta Líder — congelarla (no generar compras nuevas) hasta bajar del 24%.

## Cómo cargar los datos en la app

Archivos generados (en esta misma carpeta):

- `carga_libro_ahorro.json` — 455 movimientos limpios (sin traspasos entre tus propias cuentas, para no duplicar), 18 movimientos de ahorro, configuración y límites ya con base $1.250.000.
- `movimientos_libro_ahorro.csv` — lo mismo en CSV por si prefieres.

Configura a mano en la app: Ingreso mensual recurrente **$1.250.000**, Meta de ahorro **$4.500.000** (≈3 meses de gastos esenciales como fondo de emergencia).

### Prompt sugerido para Claude Code (importación + límites)

```
En mi app Libro de Ahorro quiero dos features:

1. IMPORTACIÓN: un botón "Importar JSON" en Configurar que lea un archivo
   con este formato: { config: {ingresoMensualRecurrente, metaAhorroTotal,
   reglaIngresosExtra}, limites: [{categoria, tipo: "maximo"|"minimo",
   porcentaje, monto, regla}], movimientos: [{fecha, tipo: "ingreso"|"gasto",
   monto, categoria, subcategoria, descripcion, banco, cuenta}],
   movimientosAhorro: [{fecha, tipo: "deposito"|"retiro", monto, cuenta,
   descripcion}] }. Debe crear las categorías que no existan y evitar
   duplicados (misma fecha + monto + descripción).

2. LÍMITES POR CATEGORÍA: en Configurar, cada categoría tiene un límite
   mensual definido como % de mi ingreso recurrente ($1.250.000). El Resumen
   debe mostrar una barra de progreso por categoría (gastado vs límite),
   alerta visual al 80% y alerta push al 100%. La categoría "Ahorro" es un
   mínimo, no un máximo: se marca cumplida cuando el depósito mensual en
   Ahorros >= límite. Reglas especiales:
   - Al registrar el sueldo, sugerir de inmediato apartar el 10% a ahorro
     con un solo tap.
   - Si un ingreso del mes supera $1.250.000, el excedente se marca como
     "extra" y la app pregunta si va a ahorro o a diversión — nunca se suma
     al disponible del presupuesto base.
```

## Datos faltantes

- Falabella Vista: cartola de **mayo** vacía y **julio** corrupta — descárgalas de nuevo y te las agrego.
- Falabella Cte: "cartola 01-07-2026.pdf" es un duplicado de junio; falta la real de julio.
