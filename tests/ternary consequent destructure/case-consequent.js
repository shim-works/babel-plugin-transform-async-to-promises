expect(await f(true, async () => ({ a: 1 }))).toBe(1);
