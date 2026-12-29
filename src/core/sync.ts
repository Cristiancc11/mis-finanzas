// Mezcla de datos entre dispositivos (función PURA, con pruebas en sync.test.ts).
// Los datos de cada usuario son un solo documento. Con la app instalada en el celular y en el PC, el último en guardar borraba lo que
// el otro había registrado. Aquí se comparan tres versiones —la última que se sincronizó (base), la de este equipo (local) y la de la
// nube (remote)— y se conservan los cambios de ambos lados.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (isObj(a) && isObj(b)) {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

/** Identidad de un elemento de lista. Los ingresos recurrentes del mes los crea cada equipo por su cuenta al empezar el mes, con ids
 *  distintos: se reconocen por la plantilla de la que salen, para no duplicar el salario al mezclar. */
function itemKey(path: string[], item: unknown): string | null {
  if (!isObj(item)) return null;
  if (path[0] === 'monthlyIncomes' && item.recurringId) return `r:${item.recurringId}`;
  return item.id === undefined || item.id === null ? null : `i:${item.id}`;
}
function index(path: string[], list: unknown[]): Map<string, unknown> | null {
  const m = new Map<string, unknown>();
  for (const it of list) {
    const k = itemKey(path, it);
    if (k === null || m.has(k)) return null;      // sin identidad clara: no se puede mezclar elemento por elemento
    m.set(k, it);
  }
  return m;
}

/** Saldos que se suman: si gasté 20 en el celular y 30 en el PC, bajan 50 (no gana uno de los dos). */
const isBalance = (path: string[]): boolean => {
  const [root, , field] = path;
  return path.length === 3 && ((root === 'pockets' && field === 'amount') || (root === 'debts' && field === 'balance'));
};

function merge(path: string[], base: unknown, local: unknown, remote: unknown): unknown {
  if (same(local, remote) || same(base, remote)) return local;
  if (same(base, local)) return remote;
  if (isBalance(path) && [base, local, remote].every((v) => typeof v === 'number' && Number.isFinite(v))) {
    const v = (local as number) + (remote as number) - (base as number);
    return path[0] === 'debts' ? Math.max(0, v) : v;
  }
  if (Array.isArray(local) && Array.isArray(remote)) {
    const l = index(path, local), r = index(path, remote), b = index(path, Array.isArray(base) ? base : []);
    if (!l || !r || !b) return local;
    const out: unknown[] = [];
    for (const [k, item] of [...r, ...[...l].filter(([k]) => !r.has(k))]) {
      const v = merge([...path, k], b.get(k), l.get(k), r.has(k) ? item : undefined);
      if (v !== undefined) out.push(v);
    }
    return out;
  }
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {};
    const out: Obj = {};
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = merge([...path, k], b[k], local[k], remote[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  // Uno lo borró y el otro lo cambió: se conserva el cambio (perder un dato es peor que volver a borrarlo).
  if (local === undefined) return remote;
  if (remote === undefined) return local;
  return local;                                   // los dos cambiaron el mismo dato: manda este equipo, que es el que se está usando
}

/** Une los cambios de este equipo y los de la nube a partir de la última versión sincronizada. No modifica sus argumentos. */
export function mergeStates<T extends object>(base: T | null | undefined, local: T, remote: T): T {
  const strip = (o: object | null | undefined): Obj => { const c = { ...(o || {}) } as Obj; delete c._rev; return c; };
  return merge([], strip(base), strip(local), strip(remote)) as T;
}
