expect(await f(false, async () => ({ a: 1 }), async () => ({ a: 2 }))).toBe(2);
