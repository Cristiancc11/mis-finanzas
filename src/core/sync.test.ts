import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStates, same } from './sync';

const base = () => ({
  _rev: 'a',
  pockets: [{ id: 1, name: 'Ahorro', amount: 1000 }, { id: 2, name: 'Efectivo', amount: 500 }],
  debts: [{ id: 7, name: 'Visa', balance: 300 }],
  transactions: { '2026-12': [{ id: 10, desc: 'Café', amount: 20 }] } as Record<string, { id: number; desc: string; amount: number }[]>,
  budgets: { '2026-12': { comida: 100, uber: 50 } }, monthlyIncomes: {} as Record<string, object[]>, targetUtilization: 3,
});
const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

test('gastos registrados en dos equipos a la vez: quedan los dos y el saldo baja por ambos', () => {
  const b = base(), l = clone(b), r = clone(b);
  l.transactions['2026-12'].push({ id: 11, desc: 'Celular', amount: 20 }); l.pockets[0].amount -= 20;
  r.transactions['2026-12'].push({ id: 12, desc: 'PC', amount: 30 }); r.pockets[0].amount -= 30; r.debts[0].balance += 40;
  const m = mergeStates(b, l, r);
  assert.deepEqual(m.transactions['2026-12'].map((t) => t.id).sort(), [10, 11, 12]);
  assert.equal(m.pockets[0].amount, 950); assert.equal(m.debts[0].balance, 340);
  assert.equal('_rev' in m, false);
  assert.deepEqual(b, base());                                         // no toca los originales
});

test('borrar en un equipo se respeta; si el otro lo editó, se conserva la edición', () => {
  const b = base(), l = clone(b), r = clone(b);
  l.transactions['2026-12'] = []; r.budgets['2026-12'].comida = 150;
  assert.deepEqual(mergeStates(b, l, r).transactions['2026-12'], []);
  assert.equal(mergeStates(b, l, r).budgets['2026-12'].comida, 150);
  r.transactions['2026-12'][0].desc = 'Café grande';
  assert.equal(mergeStates(b, l, r).transactions['2026-12'][0].desc, 'Café grande');
  assert.equal(mergeStates(b, r, l).transactions['2026-12'][0].desc, 'Café grande');
});

test('cambios en campos distintos del mismo elemento se combinan; en el mismo campo manda este equipo', () => {
  const b = base(), l = clone(b), r = clone(b);
  l.pockets[1].name = 'Billetera'; r.pockets[1].amount = 700; l.targetUtilization = 10; r.targetUtilization = 20;
  const m = mergeStates(b, l, r);
  assert.deepEqual(m.pockets[1], { id: 2, name: 'Billetera', amount: 700 });
  assert.equal(m.targetUtilization, 10);
});

test('el salario que cada equipo crea al empezar el mes no se duplica', () => {
  const b = base(), l = clone(b), r = clone(b);
  l.monthlyIncomes['2027-01'] = [{ id: 1.5, name: 'Salario', amount: 100, recurringId: 9 }];
  r.monthlyIncomes['2027-01'] = [{ id: 2.5, name: 'Salario', amount: 100, recurringId: 9 }, { id: 3, name: 'Bono', amount: 5 }];
  assert.equal(mergeStates(b, l, r).monthlyIncomes['2027-01'].length, 2);
});

test('si solo cambió un lado, el resultado es ese lado; sin base no se pierde nada', () => {
  const b = base(), r = clone(b); r.pockets.push({ id: 3, name: 'Viaje', amount: 1 });
  assert.deepEqual(mergeStates(b, clone(b), r).pockets, r.pockets);
  assert.deepEqual(mergeStates(b, r, clone(b)).pockets, r.pockets);
  const l = clone(b); l.transactions['2026-12'].push({ id: 11, desc: 'x', amount: 1 });
  assert.equal(mergeStates(null, l, r).pockets.length, 3); assert.equal(mergeStates(null, l, r).transactions['2026-12'].length, 2);
  assert.equal(same({ a: 1, b: undefined }, { a: 1 }), true); assert.equal(same([1, 2], [2, 1]), false);
});
