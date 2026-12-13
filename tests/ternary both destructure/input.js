async function(test, left, right) {
	const { a } = test ? await left() : await right();
	return a;
}
