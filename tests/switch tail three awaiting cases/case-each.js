const calls = [];
const a = async () => calls.push("a");
const b = async () => calls.push("b");
const c = async () => calls.push("c");
await f(2, a, b, c);
await f(3, a, b, c);
await f(1, a, b, c);
await f(9, a, b, c);
expect(calls).toEqual(["b", "c", "a"]);
