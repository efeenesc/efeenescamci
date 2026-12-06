/** Info object consumed by NormalCard (port of the Angular NormalCardInfo). */
export interface NormalCardInfo {
	id: number | string;
	icon_url?: string;
	name: string;
	desc: string;
	source_url: string;
	read_more?: string;
}

export interface VsCardStyleProps {
	bg900Class?: string;
	bg300Class?: string;
	hoverClass?: string;
	fgTextClass?: string;
	fgTextAccent?: string;
	fgSvg?: string;
}

/** Port of the Angular VsCardStyle class. */
export class VsCardStyle {
	bg900 = 'bg-system-900';
	bg300 = 'bg-system-700';
	hover = 'bg-system-300';
	fgText = 'text-contrast';
	fgAccent = 'text-contrast text-bold';
	fgSvg = '[&_svg]:fill-contrast';
	constructor(props?: VsCardStyleProps) {
		if (!props) return;
		if (props.bg900Class) this.bg900 = props.bg900Class;
		if (props.bg300Class) this.bg300 = props.bg300Class;
		if (props.hoverClass) this.hover = props.hoverClass;
		if (props.fgTextClass) this.fgText = props.fgTextClass;
		if (props.fgTextAccent) this.fgAccent = props.fgTextAccent;
		if (props.fgSvg) this.fgSvg = props.fgSvg;
	}
}