async function(test, left) {
	const { a } = test ? await left() : { a: 2 };
	return a;
}
