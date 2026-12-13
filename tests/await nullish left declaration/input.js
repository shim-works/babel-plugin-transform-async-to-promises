async function(value) {
	const result = (await value) ?? {};
	return result;
}
