# Cálculos de FinanzasPro — qué significa cada número

Las fórmulas viven en `src/core/finance.ts` (funciones puras) y se verifican con `npm test`.
La app antigua las usa a través de `window.FPCore`. Valores en pesos; "mes" = `AAAA-MM`.

## Mes en curso (lo que ya pasó)
| Número en pantalla | Fórmula |
|---|---|
| Total ahorrado | suma del saldo de todos los bolsillos |
| Patrimonio neto | ahorrado − saldo de tarjetas − deudas personales pendientes |
| Ingresos del mes | ingresos recurrentes del mes + ingresos extra + cashback |
| Gastos del mes | gastos del mes **sin** pagos de tarjeta (son transferencias internas) |
| Margen mensual | ingresos del mes − gastos del mes (hasta hoy) |
| Utilización de tarjetas | saldo de tarjetas ÷ cupo total (los préstamos personales NO cuentan) |

## Hacia adelante (proyecciones)
Usan referencias **estables**, no el gasto parcial del mes:

- **Gasto típico** = con historial: el mayor entre lo gastado este mes y el promedio de hasta 3 meses anteriores con gasto; sin historial: el mayor entre lo gastado y el presupuesto.
- **Ingreso típico** = ingresos recurrentes + cashback (los extras de una sola vez no se proyectan). Si todo es ocasional: promedio de hasta 3 meses anteriores.
- **Cubre X meses** = ahorrado ÷ gasto típico. **Fondo ideal** = gasto típico × 6.
- **Ingreso / gasto anual** = típico × 12. **Ahorro anual** = (ingreso típico − gasto típico) × 12. **Patrimonio en 12 meses** = patrimonio + ahorro anual.
- **Puntaje de salud**: 50 base ± reglas de cobertura, margen, ahorros vs. deuda, endeudamiento y número de bolsillos (ver `healthScore`).

## Rendimientos de ahorros (tasa E.A.)
- **Tasa**: la de cada bolsillo. Si ninguno tiene tasa propia, se usa la tasa general para todo menos el efectivo. Lo que no tiene tasa no rinde.
- **Diario** = saldo × ((1 + E.A.)^(1/365) − 1). Dividir la E.A. entre 365 exageraba el rendimiento de cada día (cerca de 4 % de más con una tasa del 8 %).
- **Retención** del 7 % sobre el TOTAL del día cuando llega a 0,055 UVT, revisada **por entidad** (los bolsillos del mismo banco se suman). Confirmar con tu contador.
- **UVT por año** (`UVT` en `src/core/finance.ts`): 2026 = $ 52.374; 2027 = $ 55.673 (Resolución DIAN 000045 del 23 de diciembre de 2026). **Cada diciembre hay que agregar la del año siguiente**; si falta, se usa la más reciente.
- **Neto** mensual y anual: interés compuesto diario ya descontada la retención.
- **Proyección**: mes a mes, revisando otra vez el tope de retención (si el saldo crece y lo cruza, empieza a descontarse) + aporte mensual (ingreso típico − gasto típico).

## Reglas de datos
- Un mes **pasado sin registros** vale 0 (no se rellena con ingresos recurrentes).
- El presupuesto de un mes nuevo **se copia del mes anterior** con valores (solo mes actual/futuros; una vez por mes).
- Gasto compartido en partes iguales: las partes suman **exactamente** el total (el sobrante de redondeo va a las primeras personas).
- Fecha de corte día 29/30/31 se ajusta al último día del mes (corte 31 en abril = 30 de abril).
- Al cargar, los números guardados como texto o `NaN` se corrigen (`sanitizeState`).

## Compras a cuotas
- Cuota (sistema francés, tasa **mensual**): `P·r·(1+r)^n / ((1+r)^n − 1)`; sin interés: `P / n`.
- Las cuotas son enteros y la **última absorbe el redondeo**: sin interés suman exactamente lo comprado (100.000 en 3 → 33.333 + 33.333 + 33.334).
- El cupo de la tarjeta se ocupa con el **capital** comprado (no con los intereses). Al borrar todo el grupo, el saldo vuelve exacto.
- "Capital bloqueado" (lo que no puedes liberar pagando antes del corte) = valor presente de las cuotas que faltan **después de la de este mes**. Con interés es menor que la suma de esas cuotas, porque esa suma incluye intereses que nunca estuvieron en el saldo.

## Editar un movimiento
- Se revierte el efecto del gasto original y se aplica el nuevo. El saldo de la tarjeta se recorta en cero **una sola vez, al final** (si ya pagaste parte de la tarjeta, editar una compra no sube el saldo).
- En un gasto compartido, lo que cada persona **ya pagó** (pago completo o abonos) se descuenta al recrear las deudas: solo se cobra lo que falta.

## Cupo de la tarjeta y compras a cuotas (v118)
- **Usado = saldo de la tarjeta.** Se descompone en *capital bloqueado por cuotas futuras* + *optimizable* (lo que sí puedes pagar para bajar la utilización). **Libre = cupo − saldo.**
- El capital bloqueado **nunca se muestra mayor que el saldo**: la barra siempre suma como máximo el 100 % del cupo.
- Si el capital que falta según el **calendario** de tus cuotas es **mayor que el saldo de la tarjeta**, NO es un error del saldo: es lo normal cuando adelantaste pagos a capital en tu banco. La app usa como verdad el saldo del banco; el calendario es solo una referencia. Se informa cuánto capital ya se adelantó (calendario − saldo).
- **Interruptor por tarjeta "Mi banco me deja adelantar el pago de mis cuotas"** (`canPrepayInstallments`): si está activo, el capital de las cuotas futuras **no se considera bloqueado**; todo el saldo es optimizable. Si está apagado (por defecto), se asume que las cuotas futuras no se pueden pagar antes.
- "Por pagar" de cada compra = suma de sus cuotas pendientes (**incluye intereses**); "capital" = lo que falta de principal. Pueden diferir, y el "por pagar" puede ser mayor que el saldo sin que haya error.
- Una compra cuyas cuotas ya pasaron todas está **terminada**: sale de la lista de activas ("Ya terminaste de pagar: …"), no bloquea cupo y su contador nunca pasa del total (antes "Cuota 5/4").

## Presupuesto (pantalla en React)
- KPIs: **Ingreso del mes** = recurrentes + extras + cashback; **Presupuesto total** = suma de los límites; **Gastado hasta hoy** = gasto de las categorías (sin pagos de tarjeta); **Margen real** = ingreso − gastado ("Si gastas todo" = ingreso − presupuesto).
- Cada categoría: `% usado = gastado ÷ presupuesto`. Estados: **excedida** (≥ 100 %), **cerca del límite** (≥ 80 %), **bajo control** (< 80 %) y **solo seguimiento** (sin límite). Se ordenan por urgencia y, dentro de cada grupo, por % real.
- Gastar **exactamente** el presupuesto cuenta como excedida y se muestra "Llegaste al límite" (antes: "Excediste $ 0").
- Las categorías sin presupuesto y sin gasto se pliegan detrás de un botón.

## Movimientos del mes (lista en React)
- **Orden:** fecha descendente; si empatan, el de creación (o id) más reciente arriba.
- **Qué se muestra:** sin rango de fechas, solo el mes que estás viendo; **con rango de fechas, todo el histórico**.
- **Filtros** (se combinan con "y"): texto en la descripción (sin importar mayúsculas), categorías, tarjeta, bolsillo, fechas, monto mínimo/máximo, solo con cashback y método de pago.
- **Filtros activos:** el rango de fechas cuenta como 1 y el de montos como 1. Un texto de solo espacios no cuenta.
- **Estadísticas** con filtros activos: cantidad de resultados, suma de montos y cashback.
- **Páginas de 10**; se muestran primera, anterior, actual, siguiente y última, con "…" en los saltos.
- **Editar y borrar** usan el mes real del movimiento (antes usaban el mes visible y fallaban con movimientos de otro mes al filtrar por fechas).

## Análisis y Conversor (gráficas en React, sin Chart.js)
- **Ingresos vs gastos**: últimos 6 meses; los pagos de tarjeta no cuentan como gasto.
- **Tasa de ahorro** del mes = (ingresos − gastos) ÷ ingresos, en % entero. Sin ingresos no hay tasa (no se dibuja el punto); gastar más de lo que entra da una tasa **negativa**.
- **Gasto por categoría**: del mes calendario actual, sin pagos de tarjeta, de mayor a menor. Una categoría desconocida se muestra con su nombre.
- **Historial del dólar**: los últimos 7, 30 o 90 días guardados. **Señal**: si la TRM de hoy está **≥ 1,5 % por debajo** del promedio del período → "buen momento para comprar"; **≥ 1,5 % por encima** → "buen momento para vender"; en medio → "en su promedio habitual". Es información histórica, no una predicción.

## Análisis: comparativa, gastos hormiga y calendario (en React)
- **Comparativa vs mes anterior**: por defecto compara el **mismo período** (del 1 al día de hoy en ambos meses) para comparar lo mismo con lo mismo; el botón "Mes completo" compara el mes anterior entero. **No incluye pagos de tarjeta** (antes los sumaba como gasto y aparecían como categoría). `%` por categoría = (ahora − antes) ÷ antes; sube/baja si el cambio supera el 10 %; sin gasto anterior se marca "nuevo".
- **Gastos hormiga**: gastos de **≤ 50.000** que se repiten (2 o más veces) con las mismas dos primeras palabras de la descripción. **No cuentan** los pagos de tarjeta ni las cuotas de compras a plazos. Proyección anual = total ÷ meses distintos en que aparece × 12. Función Pro.
- **Calendario**: cortes de tarjeta y recordatorios (únicos, mensuales desde el mes en que empiezan, anuales). Un día que no existe ese mes (29, 30 o 31) cae en el último día del mes. Los textos se muestran como texto, no como HTML.
- **Recordatorios (calendario)**: al crear, editar o borrar un recordatorio se actualiza **a la vez** el estado en memoria, el almacenamiento y la nube. Antes solo se escribían en el almacenamiento y la nube: la pantalla no los veía hasta recargar y el siguiente guardado normal (por ejemplo, registrar un gasto) los borraba. El calendario muestra el nombre del recordatorio dentro de su día (en celular, su ícono) y permite navegar entre meses. La frecuencia por defecto del formulario es "Cada mes".

## Tarjetas (parte superior, en React)
- **Resumen**: cupo total = suma de los cupos; saldo total = suma de los saldos; disponible = cupo − saldo; **utilización general** = saldo ÷ cupo (sin cupo no hay %, no es infinito); **cashback del mes** = cashback de las compras del mes hechas con tus tarjetas (el cashback de un pago con débito no cuenta).
- **Consejo**: una tarjeta que corta **hoy o mañana** y todavía necesita pago manda sobre todo lo demás. Si no hay nada urgente: sin saldo → "Excelente"; utilización ≤ 30 % → "Buen manejo"; ≤ 50 % → "Atención"; > 50 % → "Utilización alta". Con saldo pero **sin cupo registrado** avisa "Falta el cupo" (antes decía "Excelente").
- **Objetivo de utilización** (por defecto 3 %): el porcentaje del cupo que quieres **tener usado** en cada corte (el texto anterior decía "libre", que era al revés). Se guarda entre 1 y 100; fuera de ese rango se rechaza. Muestra el saldo máximo que equivale en tu cupo total.
- **Próximos pagos**: cortes ordenados del más cercano al más lejano; color rojo si faltan ≤ 1 día, ámbar ≤ 3, azul ≤ 7, neutro si son más.

## Tarjetas: lista de tarjetas (en React)
- **Cartera**: cada tarjeta con proporción real (máximo 360 px de ancho); se elige una para ver su detalle (en celular, carrusel horizontal). El detalle va en dos columnas: a la izquierda utilización, corte y aviso de pago; a la derecha cuotas, desglose del cupo, compras del mes y edición rápida.
- **Compras del mes de una tarjeta**: una compra en cuotas pesa **su cuota** (no el precio completo); un gasto compartido o prestado pesa **el total** (la tarjeta se cargó por todo, no solo por tu parte). El cashback suma el de esas compras.
- **Barra de utilización**: ≤ 10 % verde, ≤ 30 % ámbar, más de 30 % rojo (antes todo lo que pasaba de 10 % era ámbar).
- El mensaje de "utilización óptima" usa **tu objetivo** (antes decía siempre "3 %"). El logo VISA ya no se corta.

## Cambios de la versión 3 (v120)

### Pago recomendado antes del corte
- `pago = menor entre (saldo − objetivo) y lo que sí se puede pagar`, y nunca menos que la cuota obligatoria del mes. `objetivo = cupo × % de utilización`.
- Antes el objetivo se restaba solo a la parte optimizable: con cupo de 10 M, objetivo 3 %, saldo de 1 M y 200.000 en cuotas futuras, recomendaba 500.000 y quedabas en 5 %. Lo correcto son 700.000.
- Si todo el saldo son cuotas futuras y supera el objetivo, dice "nada que adelantar" (antes: "utilización óptima").

### Tarjetas y movimientos
- **Tasa de la tarjeta**: siempre efectiva anual. El formulario de edición la pedía "mensual"; una tasa de 5 % o menos se interpreta como mensual y se convierte (2,1 % mensual → 28,32 % E.A.).
- **Pago mayor al saldo**: se guarda cuánto se descontó de verdad (`payApplied`); al borrar o editar el pago vuelve solo eso.
- **Cashback al editar**: el % se calcula sobre lo cargado a la tarjeta. Antes, editar un gasto compartido duplicaba el cashback y uno prestado lo dejaba en cero.
- **Compra a cuotas compartida o prestada**: tu gasto mensual es tu parte (`amount`); la tarjeta carga la cuota completa (`installment.cardAmount`). Al borrar la compra se borran también las cuentas por cobrar.
- **Editar una cuota**: descripción y categoría cambian en toda la compra; la fecha, solo en esa cuota. Monto, tarjeta y reparto no se editan por cuota.

### Ingresos
- Un mes sin ingresos vale 0 también en Resumen y en los PDF (antes sumaban el salario actual).
- **Fin de mes automático**: un pago del día 26 en adelante cuenta para el mes siguiente, todos los meses igual.

### Otros
- **Importar extractos**: "45.000" son 45.000 (antes 45). Un abono entra como ingreso, no como gasto. Lo que ya estaba registrado llega desmarcado.
- **Metas**: 100 % solo cuando se cumple. Una meta vinculada a un bolsillo avanza también en el Resumen (antes salía en 0 %).
- **Perfil**: "Patrimonio neto" resta tarjetas y deudas, igual que Resumen.
- **PDF anual**: cada mes con su nombre correcto (salían corridos uno) y sin meses futuros.
- **Vencimientos y recordatorios**: si vence hoy, dice hoy; los días 29 a 31 caen en el último día del mes.

## Sincronización entre equipos (`src/core/sync.ts`)
- Se guarda primero en el equipo y después en la nube. `_rev` identifica cada versión guardada.
- Si otro equipo guardó antes, se comparan la última versión común, la local y la de la nube, y quedan los cambios de ambos.
- **Saldos** de bolsillos y tarjetas: se suman los movimientos de los dos lados (−20 y −30 → −50).
- El mismo dato cambiado en los dos: manda el equipo que está guardando. Uno lo borró y el otro lo editó: se conserva la edición.
- El salario que cada equipo crea al empezar el mes se reconoce por su plantilla y no se duplica.
