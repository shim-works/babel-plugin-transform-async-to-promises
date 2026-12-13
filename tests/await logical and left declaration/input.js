async function(value) {
	const result = (await value) && "second";
	return result;
}
