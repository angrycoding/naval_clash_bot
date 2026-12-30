import userLocale from './userLocale';

export default (count: number, arr: string[]) => {
	// 21, 31... are singular only in these languages
	if (userLocale !== 'ru' && userLocale !== 'uk') return [count, arr[count === 1 ? 0 : 2]].join(' ');
	const newCount = count % 100;
	if (newCount >= 11 && newCount <= 19) return [count, arr[2]].join(' ');
	const i = newCount % 10;
	if (i === 1) return [count, arr[0]].join(' ');
	if (i === 2 || i === 3 || i === 4) return [count, arr[1]].join(' ');
	return [count, arr[2]].join(' ');
}