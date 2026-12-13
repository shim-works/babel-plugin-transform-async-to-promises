expect(await f(false, async () => ({ a: 1 }))).toBe(2);
