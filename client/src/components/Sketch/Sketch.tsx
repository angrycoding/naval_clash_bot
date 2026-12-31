import React from 'react';

// Draws the frame of the field with a pen and a ruler, and ships with a pen only.
// All coordinates are in cells.

const SIZE = 10;

// frame: lines are straight, but a bit slanted and go a bit further than the corner
const FRAME_SLANT = 0.05;
const FRAME_OVERSHOOT = 0.1;

// ships: lines are wavy
const SHIP_WOBBLE = 0.05;
const SHIP_OVERSHOOT = 0.12;
// ships are a bit smaller than their cells
const SHIP_INSET = 0.07;

// pen goes along the sides of the ship twice
const SHIP_STROKES = [
	{ width: 2.2, opacity: 1 },
	{ width: 1.3, opacity: 0.75 }
];

type Point = [along: number, across: number];

// always the same number from 0 to 1 for the same arguments, so the picture doesn't change when it's rendered again
const random = (...args: number[]): number => {
	let hash = 2166136261;
	for (const arg of args) {
		hash = Math.imul(hash ^ Math.round(arg * 1000), 16777619);
		hash = Math.imul(hash ^ (hash >>> 13), 1540483477);
		hash ^= hash >>> 15;
	}
	return (hash >>> 0) / 4294967296;
}

const isOnFrame = (position: number) => position === 0 || position === SIZE;

const getPath = (isHorizontal: boolean, points: Point[]): string => {
	const format = ([along, across]: Point) => (
		isHorizontal ? [along, across] : [across, along]
	).map(value => value.toFixed(3)).join(' ');
	let result = `M${format(points[0])}`;
	for (let c = 1; c < points.length - 1; c++) {
		const [point, next] = [points[c], points[c + 1]];
		const end: Point = (c === points.length - 2 ? next : [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2]);
		result += `Q${format(point)} ${format(end)}`;
	}
	return points.length === 2 ? `${result}L${format(points[1])}` : result;
}

const getFrame = (seed: number) => [true, false].map(isHorizontal => [0, SIZE].map(position => {
	const getRandom = (index: number) => random(seed, Number(isHorizontal), position, index);
	const slant = (index: number) => position + (getRandom(index) * 2 - 1) * FRAME_SLANT;
	return getPath(isHorizontal, [
		[-getRandom(1) * FRAME_OVERSHOOT, slant(2)],
		[SIZE + getRandom(3) * FRAME_OVERSHOOT, slant(4)]
	]);
}).join('')).join('');

const getShipSide = (isHorizontal: boolean, position: number, from: number, to: number, seed: number) => {
	// depends only on the place on the field, so the line stays the same when the next cell of the ship is opened
	const getRandom = (along: number, index: number) => random(seed, Number(isHorizontal), position, along, index);
	const getAcross = (along: number) => position + (getRandom(along, 0) * 2 - 1) * SHIP_WOBBLE;
	// line that comes to the frame ends there
	const getOvershoot = (along: number) => isOnFrame(along) ? 0 : getRandom(along, 1) * SHIP_OVERSHOOT;
	const points: Point[] = [[from - getOvershoot(from), getAcross(from)]];
	for (let along = Math.floor(from) + 0.5; along < to; along++) points.push([along, getAcross(along)]);
	points.push([to + getOvershoot(to), getAcross(to)]);
	return getPath(isHorizontal, points);
}

interface Ship {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

const getShip = ({ left, top, right, bottom }: Ship, seed: number) => {
	const inset = (position: number, value: number) => isOnFrame(position) ? position : position + value;
	const [x1, y1] = [inset(left, SHIP_INSET), inset(top, SHIP_INSET)];
	const [x2, y2] = [inset(right, -SHIP_INSET), inset(bottom, -SHIP_INSET)];
	return [
		{ isHorizontal: true, position: y1, from: x1, to: x2 },
		{ isHorizontal: false, position: x2, from: y1, to: y2 },
		{ isHorizontal: true, position: y2, from: x1, to: x2 },
		{ isHorizontal: false, position: x1, from: y1, to: y2 }
	]
		// nobody draws the side that lies on the frame
		.filter(({ position }) => !isOnFrame(position))
		.map(({ isHorizontal, position, from, to }) => getShipSide(isHorizontal, position, from, to, seed))
		.join('');
}

const getShips = (isShip: (index: number) => boolean) => {
	const result: Ship[] = [];
	const isShipAt = (x: number, y: number) => (
		x >= 0 && y >= 0 && x < SIZE && y < SIZE && isShip(y * SIZE + x)
	);
	for (let top = 0; top < SIZE; top++) for (let left = 0; left < SIZE; left++) {
		if (!isShipAt(left, top) || isShipAt(left - 1, top) || isShipAt(left, top - 1)) continue;
		let right = left + 1, bottom = top + 1;
		while (isShipAt(right, top)) right++;
		while (isShipAt(left, bottom)) bottom++;
		result.push({ left, top, right, bottom });
	}
	return result;
}

interface Props {
	seed: number;
	className?: string;
}

const Svg = (props: { className?: string, children: any }) => (
	<svg
		className={props.className} viewBox={`0 0 ${SIZE} ${SIZE}`}
		fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"
	>{props.children}</svg>
);

export const Frame = React.memo(({ seed, className }: Props) => (
	<Svg className={className}>
		<path d={getFrame(seed)} strokeWidth={2.4} vectorEffect="non-scaling-stroke" />
	</Svg>
));

export const Ships = ({ seed, className, isShip }: Props & { isShip: (index: number) => boolean }) => {
	const ships = getShips(isShip);
	return <Svg className={className}>
		{SHIP_STROKES.map(({ width, opacity }, index) => (
			<path
				key={index}
				d={ships.map(ship => getShip(ship, seed + index)).join('')}
				strokeWidth={width} opacity={opacity} vectorEffect="non-scaling-stroke"
			/>
		))}
	</Svg>
}
