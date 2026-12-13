async function(value) {
	const result = (await value) || "fallback";
	return result;
}
