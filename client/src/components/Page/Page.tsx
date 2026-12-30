import { useLayoutEffect, useRef } from 'react';
import styles from './Page.module.scss';
import theme from '../../index.module.scss';
import generateGrid from '../../utils/generateGrid';

// everything is placed on the same grid, like on the squared paper:
// field is 10 cells + 1 cell for the legend, and there is 1 cell between the fields
const FIELD_CELLS = 11;
const BOTH_FIELDS_CELLS = FIELD_CELLS * 2 + 1;

// minimal space around the fields (both sides together)
const MARGIN_CELLS = 0.5;

const PAGE_GRID_BG = generateGrid(1.2, '100%', theme.smallGridColor);

const Page = (props: { children: any }) => {

	const ref = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {

		const element = ref.current;
		if (!element) return;

		const update = () => {
			const { clientWidth: width, clientHeight: height } = element;
			const isPortrait = window.matchMedia('(orientation: portrait)').matches;
			const columns = (isPortrait ? FIELD_CELLS : BOTH_FIELDS_CELLS);
			const rows = (isPortrait ? BOTH_FIELDS_CELLS : FIELD_CELLS);
			// whole number of the screen pixels, otherwise browser rounds background and fields differently
			const ratio = (window.devicePixelRatio || 1);
			const floor = (value: number) => Math.floor(value * ratio) / ratio;
			const cell = floor(Math.min(width / (columns + MARGIN_CELLS), height / (rows + MARGIN_CELLS)));
			element.style.setProperty('--cell', `${cell}px`);
			element.style.setProperty('--left', `${floor((width - cell * columns) / 2)}px`);
			element.style.setProperty('--top', `${floor((height - cell * rows) / 2)}px`);
		}

		update();
		const observer = new ResizeObserver(update);
		observer.observe(element);
		return () => observer.disconnect();

	}, []);

	return <div ref={ref} className={styles.page}>
		<div className={styles.grid} style={{ backgroundImage: PAGE_GRID_BG.backgroundImage }} />
		{props.children}
	</div>

}

export default Page;
