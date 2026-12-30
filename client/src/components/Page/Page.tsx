import { useLayoutEffect, useRef } from 'react';
import styles from './Page.module.scss';
import theme from '../../index.module.scss';
import generateGrid from '../../utils/generateGrid';

// everything is placed on the same grid, like on the squared paper:
// field is 10 cells + 1 cell for the legend, and there is 1 cell between the fields
const FIELD_CELLS = 11;
const BOTH_FIELDS_CELLS = FIELD_CELLS * 2 + 1;

// Optical alignment: legend is only on one side of the fields, so when the frame is exactly in the center
// everything looks shifted to the legend. Move it a bit to the opposite side (in cells).
const OPTICAL_SHIFT = 0.25;

// how many cells should fit into the screen along both fields and across them
const CELLS_ALONG = BOTH_FIELDS_CELLS + 0.5;
const CELLS_ACROSS = FIELD_CELLS + 0.5;

const PAGE_GRID_BG = generateGrid(1.2, '100%', theme.smallGridColor);

const Page = (props: { children: any }) => {

	const ref = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {

		const element = ref.current;
		if (!element) return;

		const update = () => {
			const { clientWidth: width, clientHeight: height } = element;
			const isPortrait = window.matchMedia('(orientation: portrait)').matches;
			// whole number of the screen pixels, otherwise browser rounds background and fields differently
			const ratio = (window.devicePixelRatio || 1);
			const floor = (value: number) => Math.floor(value * ratio) / ratio;
			const [ along, across ] = (isPortrait ? [height, width] : [width, height]);
			const cell = floor(Math.min(along / CELLS_ALONG, across / CELLS_ACROSS));
			const alongStart = `${floor((along - cell * BOTH_FIELDS_CELLS) / 2)}px`;
			const acrossStart = `${floor((across - cell * 10) / 2 + cell * OPTICAL_SHIFT) - cell}px`;
			element.style.setProperty('--cell', `${cell}px`);
			element.style.setProperty('--left', isPortrait ? acrossStart : alongStart);
			element.style.setProperty('--top', isPortrait ? alongStart : acrossStart);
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
