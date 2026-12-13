expect(await f(true, async () => ({ a: 1 }), async () => ({ a: 2 }))).toBe(1);
