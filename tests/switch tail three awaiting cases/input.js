async function(n, a, b, c) {
	switch (n) {
		case 1:
			await a();
			break;
		case 2:
			await b();
			break;
		case 3:
			await c();
			break;
	}
}
