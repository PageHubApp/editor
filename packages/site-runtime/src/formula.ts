/**
 * Formulas, interpreted, never compiled to JavaScript: a collection's computed fields, a custom tool's numbers and a
 * form's `data-calc`.
 *
 * Expressions are written by whoever can edit a collection's schema, and they
 * run on the server on every public read, so they get no path to Node at all:
 * a `new Function` body still resolves `process` and friends from the global
 * scope. Instead this parses a small JS-shaped language and walks the tree.
 *
 * Supported:
 *  - literals: numbers, 'single' / "double" strings, true, false, null
 *  - `row.<field>` (and nested `row.<ref>.<field>` after ref expansion)
 *  - `+ - * / %`, `=== !== == != < <= > >=`, `&& || ??`, `!`, unary `-`/`+`
 *  - `cond ? a : b`, parentheses
 *  - `Math.<fn>(…)` for the functions in MATH_FNS, and `Math.PI`
 *  - string/number methods in STRING_METHODS / NUMBER_METHODS, and `.length`
 *  - `row.list[0]` / `row.map['key']` with a literal index or key
 *
 * Any string the formula builds is capped at MAX_STRING characters, so one
 * formula can't allocate its way into an out-of-memory crash on a public read.
 *
 * Member access only reads own properties of plain objects/arrays, so
 * `constructor`, `__proto__` and prototype methods are unreachable.
 *
 * A custom tool's formulas (`evalFormula`) are the same language with the names written bare: `sqft * rate` instead of
 * `row.sqft * row.rate`, and `round(x, 2)` instead of `Math.round`. `most(a, b, c)` is the value that comes up most.
 *
 * Parsed trees are LRU-cached (~200 entries) by expression string. A parse
 * error or a runtime error returns `null`.
 */

/** Any fault in a formula, parsing or running: it ends as `null`, so nobody reads a reason. */
const bad = () => new Error("formula");

type Node =
  | { k: "lit"; v: unknown }
  | { k: "row" }
  | { k: "math" }
  | { k: "get"; obj: Node; name: string }
  | { k: "call"; obj: Node; name: string; args: Node[] }
  | { k: "un"; op: string; a: Node }
  | { k: "bin"; op: string; a: Node; b: Node }
  | { k: "cond"; test: Node; yes: Node; no: Node };

const MATH_FNS = new Set([
  "abs", "ceil", "floor", "round", "trunc", "sign", "min", "max", "pow", "sqrt", "log", "log10", "exp", "most",
]);
const STRING_METHODS = new Set([
  "toUpperCase", "toLowerCase", "trim", "slice", "substring", "includes", "startsWith", "endsWith",
  "padStart", "padEnd", "replace", "split", "indexOf", "charAt", "concat", "repeat",
]);
const NUMBER_METHODS = new Set(["toFixed", "toString", "toPrecision", "toLocaleString"]);
const ARRAY_METHODS = new Set(["join", "includes", "indexOf", "slice"]);

const MAX_LENGTH = 1000;
const MAX_STRING = 10_000;
// Methods whose first argument is a target length or count.
const SIZED_METHODS = new Set(["padStart", "padEnd", "repeat"]);
const PUNCT = ["===", "!==", "==", "!=", "<=", ">=", "&&", "||", "??", "<", ">", "+", "-", "*", "/", "%", "!", "?", ":", "(", ")", "[", "]", ".", ","];

type Tok = { t: "num" | "str" | "id" | "p"; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] ?? ""))) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i))!;
      out.push({ t: "num", v: m[0] });
      i += m[0].length;
      continue;
    }
    if (c === "'" || c === '"') {
      let s = "";
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === "\\" && i + 1 < src.length) {
          const n = src[i + 1]!;
          s += n === "n" ? "\n" : n === "t" ? "\t" : n;
          i += 2;
        } else s += src[i++];
      }
      if (src[i] !== c) throw bad();
      i++;
      out.push({ t: "str", v: s });
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i))!;
      out.push({ t: "id", v: m[0] });
      i += m[0].length;
      continue;
    }
    const p = PUNCT.find(op => src.startsWith(op, i));
    if (!p) throw bad();
    out.push({ t: "p", v: p });
    i += p.length;
  }
  return out;
}

const BINARY_LEVELS: string[][] = [
  ["||", "??"],
  ["&&"],
  ["===", "!==", "==", "!="],
  ["<", "<=", ">", ">="],
  ["+", "-"],
  ["*", "/", "%"],
];

/** `bare`: a name on its own is a field of `row`, and `round(…)` is `Math.round(…)`. */
function parse(src: string, bare = false): Node {
  const toks = tokenize(src);
  let pos = 0;
  const peek = () => toks[pos];
  const isP = (v: string) => peek()?.t === "p" && peek()!.v === v;
  const expect = (v: string) => {
    if (!isP(v)) throw bad();
    pos++;
  };

  function ternary(): Node {
    const test = binary(0);
    if (!isP("?")) return test;
    pos++;
    const yes = ternary();
    expect(":");
    return { k: "cond", test, yes, no: ternary() };
  }

  function binary(level: number): Node {
    if (level === BINARY_LEVELS.length) return unary();
    let a = binary(level + 1);
    while (peek()?.t === "p" && BINARY_LEVELS[level]!.includes(peek()!.v)) {
      const op = toks[pos++]!.v;
      a = { k: "bin", op, a, b: binary(level + 1) };
    }
    return a;
  }

  function unary(): Node {
    if (isP("!") || isP("-") || isP("+")) {
      const op = toks[pos++]!.v;
      return { k: "un", op, a: unary() };
    }
    return postfix();
  }

  function postfix(): Node {
    let node = primary();
    while (isP(".") || isP("[")) {
      if (isP("[")) {
        pos++;
        const key = toks[pos++];
        if (key?.t !== "num" && key?.t !== "str") throw bad();
        expect("]");
        node = { k: "get", obj: node, name: key.v };
        continue;
      }
      pos++;
      const name = toks[pos++];
      if (name?.t !== "id") throw bad();
      if (isP("(")) {
        node = { k: "call", obj: node, name: name.v, args: callArgs() };
      } else {
        node = { k: "get", obj: node, name: name.v };
      }
    }
    return node;
  }

  function callArgs(): Node[] {
    expect("(");
    const args: Node[] = [];
    while (!isP(")")) {
      args.push(ternary());
      if (!isP(")")) expect(",");
    }
    pos++;
    return args;
  }

  function mathCall(name: string): Node {
    if (!MATH_FNS.has(name)) throw bad();
    const args = callArgs();
    const math = (fn: string, ...a: Node[]): Node => ({ k: "call", obj: { k: "math" }, name: fn, args: a });
    if (name !== "round" || args.length !== 2) return math(name, ...args);
    const scale = math("pow", { k: "lit", v: 10 }, args[1]!);
    return { k: "bin", op: "/", a: math("round", { k: "bin", op: "*", a: args[0]!, b: scale }), b: scale };
  }

  function primary(): Node {
    const tok = toks[pos++];
    if (!tok) throw bad();
    if (tok.t === "num") return { k: "lit", v: Number(tok.v) };
    if (tok.t === "str") return { k: "lit", v: tok.v };
    if (tok.t === "p" && tok.v === "(") {
      const inner = ternary();
      expect(")");
      return inner;
    }
    if (tok.t === "id") {
      if (tok.v === "row" && !bare) return { k: "row" };
      if (tok.v === "Math") return { k: "math" };
      if (tok.v === "true") return { k: "lit", v: true };
      if (tok.v === "false") return { k: "lit", v: false };
      if (tok.v === "null" || tok.v === "undefined") return { k: "lit", v: null };
      if (bare) return isP("(") ? mathCall(tok.v) : { k: "get", obj: { k: "row" }, name: tok.v };
    }
    throw bad();
  }

  const tree = ternary();
  if (pos !== toks.length) throw bad();
  return tree;
}

const MATH = Symbol("Math");

function readProp(obj: unknown, name: string): unknown {
  if (obj === MATH) return name === "PI" ? Math.PI : name === "E" ? Math.E : null;
  if (name === "length" && (typeof obj === "string" || Array.isArray(obj))) return obj.length;
  if (obj === null || typeof obj !== "object") return null;
  if (!Array.isArray(obj) && Object.getPrototypeOf(obj) !== Object.prototype && Object.getPrototypeOf(obj) !== null) {
    return null;
  }
  return Object.prototype.hasOwnProperty.call(obj, name) ? (obj as Record<string, unknown>)[name] : null;
}

/** The value given most often, blanks aside; a tie goes to the one given first. */
function most(args: unknown[]): unknown {
  const seen = new Map<unknown, number>();
  for (const a of args.flat()) if (a !== null && a !== undefined && a !== "") seen.set(a, (seen.get(a) ?? 0) + 1);
  let best: unknown = null;
  for (const [value, n] of seen) if (n > (seen.get(best) ?? 0)) best = value;
  return best;
}

function callMethod(obj: unknown, name: string, args: unknown[]): unknown {
  if (obj === MATH) {
    if (!MATH_FNS.has(name)) throw bad();
    if (name === "most") return most(args);
    return (Math as any)[name](...args);
  }
  if (SIZED_METHODS.has(name) && Number(args[0]) * (name === "repeat" ? String(obj).length : 1) > MAX_STRING) {
    throw bad();
  }
  if (typeof obj === "string" && STRING_METHODS.has(name)) return (obj as any)[name](...args);
  if (typeof obj === "number" && NUMBER_METHODS.has(name)) return (obj as any)[name](...args);
  if (Array.isArray(obj) && ARRAY_METHODS.has(name)) return (obj as any)[name](...args);
  throw bad();
}

function evaluate(node: Node, row: Record<string, any>): any {
  switch (node.k) {
    case "lit":
      return node.v;
    case "row":
      return row;
    case "math":
      return MATH;
    case "get":
      return readProp(evaluate(node.obj, row), node.name);
    case "call":
      return capped(callMethod(evaluate(node.obj, row), node.name, node.args.map(a => evaluate(a, row))));
    case "un": {
      const a = evaluate(node.a, row);
      return node.op === "!" ? !a : node.op === "-" ? -a : +a;
    }
    case "cond":
      return evaluate(node.test, row) ? evaluate(node.yes, row) : evaluate(node.no, row);
    case "bin": {
      if (node.op === "&&") return evaluate(node.a, row) && evaluate(node.b, row);
      if (node.op === "||") return evaluate(node.a, row) || evaluate(node.b, row);
      if (node.op === "??") return evaluate(node.a, row) ?? evaluate(node.b, row);
      const a = evaluate(node.a, row);
      const b = evaluate(node.b, row);
      switch (node.op) {
        case "+": return capped(a + b);
        case "-": return a - b;
        case "*": return a * b;
        case "/": return a / b;
        case "%": return a % b;
        case "===": return a === b;
        case "!==": return a !== b;
        case "==": return a == b;
        case "!=": return a != b;
        case "<": return a < b;
        case "<=": return a <= b;
        case ">": return a > b;
        case ">=": return a >= b;
      }
    }
  }
  throw bad();
}

function capped<T>(value: T): T {
  if (typeof value === "string" && value.length > MAX_STRING) throw bad();
  return value;
}

const CACHE = new Map<string, Node | null>();
const CACHE_LIMIT = 200;

function getParsed(expression: string, bare = false): Node | null {
  const key = bare ? `bare:${expression}` : expression;
  if (CACHE.has(key)) {
    const cached = CACHE.get(key) as Node | null;
    CACHE.delete(key);
    CACHE.set(key, cached);
    return cached;
  }
  let tree: Node | null;
  try {
    tree = expression.length > MAX_LENGTH ? null : parse(expression, bare);
  } catch {
    tree = null;
  }
  CACHE.set(key, tree);
  if (CACHE.size > CACHE_LIMIT) {
    const oldest = CACHE.keys().next().value;
    if (oldest !== undefined) CACHE.delete(oldest);
  }
  return tree;
}

export function evalExpression(expression: string, row: Record<string, any>): any {
  if (typeof expression !== "string" || expression.trim() === "") return null;
  return run(getParsed(expression), row);
}

/** The same language with bare names: `sqft * 2.5`, where `values.sqft` is a number. */
export function evalFormula(formula: string, values: Record<string, any>): any {
  return run(getParsed(formula, true), values);
}

/** The names a formula reads, as dotted paths (`sqft`, `service.price`). Null when it can't be read at all. */
export function formulaNames(formula: string): string[] | null {
  const tree = formula.trim() ? getParsed(formula, true) : null;
  if (!tree) return null;
  const out = new Set<string>();
  const pathOf = (n: Node): string | null => {
    if (n.k !== "get") return null;
    if (n.obj.k === "row") return n.name;
    const parent = pathOf(n.obj);
    return parent && `${parent}.${n.name}`;
  };
  const walk = (n: Node): void => {
    const path = pathOf(n);
    if (path) return void out.add(path);
    if (n.k === "get" || n.k === "call") walk(n.obj);
    if (n.k === "call") n.args.forEach(walk);
    if (n.k === "un") walk(n.a);
    if (n.k === "bin") [n.a, n.b].forEach(walk);
    if (n.k === "cond") [n.test, n.yes, n.no].forEach(walk);
  };
  walk(tree);
  return [...out];
}

function run(tree: Node | null, row: Record<string, any>): any {
  if (!tree) return null;
  try {
    const result = evaluate(tree, row);
    return result === undefined || result === MATH ? null : result;
  } catch {
    return null;
  }
}
