// Runs each async function natively and compiled by the plugin, and expects the same
// result. The fixture tests compare output text; this catches a compiled function that
// parses fine but computes something else, as `(await x) || {}` once did.
const asyncToPromises = require("./async-to-promises");

// Babel 6's parser predates `??`, so it skips the cases that use it.
const environments = {
	"babel 6": { babel: require("babel-core"), parsesNullish: false },
	"babel 7": { babel: require("@babel/core"), parsesNullish: true },
};

// Each body runs inside `async function f(g)`, where g(v) resolves to v.
const cases = {
	"logical or with the await on the left, in a declaration": "const s = (await g(null)) || {}; return s;",
	"nullish with the await on the left, in a declaration": "const s = (await g(null)) ?? { d: 1 }; return s;",
	"nullish keeps a falsy value that is not nullish": "const s = (await g(0)) ?? 9; return s;",
	"logical and with the await on the left, in a declaration": "const s = (await g(5)) && 7; return s;",
	"logical or chain of awaits, in a declaration": "const v = (await g(null)) || (await g(0)) || 'x'; return v;",
	"logical or with the await on the right": "const s = null || (await g(3)); return s;",
	"logical and with the await on the right": "const s = 1 && (await g(6)); return s;",
	"logical or with awaits on both sides": "const s = (await g(0)) || (await g(4)); return s;",
	"logical or fallback, then the variable changes": "let s = (await g(null)) || 2; s += 1; return s;",
	"logical or fallback among other declarators": "const a = 1, s = (await g(null)) || 2, b = 3; return a + s + b;",
	"logical or fallback into a destructuring pattern": "const { a = 1 } = (await g(null)) || {}; return a;",
	"logical or fallback in a return": "return (await g(null)) || {};",
	"logical or fallback as a call argument": "return Object.assign({}, (await g(null)) || { a: 1 });",
	"ternary with one awaiting branch, into a pattern": "const { a } = 1 ? await g({ a: 4 }) : { a: 5 }; return a;",
	"ternary with two awaiting branches, into an identifier": "const v = 0 ? await g(4) : await g(5); return v;",
	"ternary with two awaiting branches, into an object pattern":
		"const { a } = 1 ? await g({ a: 4 }) : await g({ a: 5 }); return a;",
	"ternary with two awaiting branches, into an array pattern":
		"const [x, y] = 0 ? await g([1, 2]) : await g([3, 4]); return x + y;",
	"switch ending the function, three awaiting cases, no match":
		"const log = []; const run = async (n) => { switch (n) { case 1: await g(log.push('a')); break; case 2: await g(log.push('b')); break; case 3: await g(log.push('c')); break; } }; await run(2); await run(3); await run(1); await run(9); return log.join('');",
	"switch ending the function, two awaiting cases, no match":
		"const log = []; const run = async (n) => { switch (n) { case 1: await g(log.push('a')); break; case 2: await g(log.push('b')); break; } }; await run(2); await run(1); await run(9); return log.join('');",
	"switch followed by a statement, three awaiting cases, no match":
		"const log = []; const run = async (n) => { switch (n) { case 1: await g(log.push('a')); break; case 2: await g(log.push('b')); break; case 3: await g(log.push('c')); break; } return 0; }; await run(2); await run(3); await run(1); await run(9); return log.join('');",
	"switch with a braceless awaiting if inside a block case":
		"const log = []; const run = async (n, v) => { switch (n) { case 1: { if (v != null) await g(log.push('a' + v)); break; } case 2: await g(log.push('b')); break; case 3: await g(log.push('c')); break; } }; await run(1, null); await run(1, 7); await run(3); return log.join('');",
	"switch with awaiting cases that fall through":
		"const log = []; const run = async (n) => { switch (n) { case 1: await g(log.push('a')); case 2: await g(log.push('b')); break; default: await g(log.push('d')); } }; await run(1); await run(2); await run(9); return log.join('');",
	"switch falling through into an empty last case":
		"const log = []; const run = async (n) => { switch (n) { case 1: await g(log.push('a')); case 2: } }; await run(1); await run(2); await run(9); return log.join('');",
	"switch with awaiting case tests, falling through to the end":
		"const log = []; const run = async (n) => { switch (n) { case await g(1): log.push('a'); case await g(2): await g(log.push('b')); } }; await run(1); await run(2); await run(9); return log.join('');",
	"switch with awaiting case tests and a default last":
		"const log = []; const run = async (n) => { switch (n) { case await g(1): await g(log.push('a')); default: log.push('d'); } }; await run(1); await run(9); return log.join('');",
	"switch with awaits in expressions":
		"let r = ''; for (const n of ['a', 'b', 'c']) { switch (n) { case 'a': r += await g(1); break; case 'b': r += await g(2); break; case 'c': r += await g(3); break; } } return r;",
};

const variants = {
	"inlined helpers": {},
	"hoisted and minified": { hoist: true, minify: true },
};

const g = (value) => Promise.resolve(value);

const run = (code) => {
	const module = { exports: {} };
	new Function("module", "g", code)(module, g);
	return module.exports(g);
};

const settle = async (code) => {
	try {
		return { value: await run(code) };
	} catch (error) {
		return { error: String(error) };
	}
};

for (const [environmentName, environment] of Object.entries(environments)) {
	const pluginUnderTest = asyncToPromises(environment.babel);
	for (const [variantName, options] of Object.entries(variants)) {
		describe(`runtime equivalence, ${environmentName}, ${variantName}`, () => {
			for (const [caseName, body] of Object.entries(cases)) {
				const usesNullish = body.includes("??");
				if (usesNullish && !environment.parsesNullish) {
					continue;
				}
				test(caseName, async () => {
					const source = `module.exports = async function f(g) { ${body} };`;
					const compiled = environment.babel.transform(source, {
						babelrc: false,
						plugins: [[pluginUnderTest, options]],
					}).code;
					expect(await settle(compiled)).toEqual(await settle(source));
				});
			}
		});
	}
}
