const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Parses an XML property list (e.g. a `.tmTheme`) with the browser's own XML parser. */
export function parsePlist(xml: string): unknown {
	const doc = new DOMParser().parseFromString(xml, 'application/xml');
	if (doc.getElementsByTagName('parsererror').length) throw new Error('Invalid plist');
	const root = doc.documentElement.firstElementChild;
	return root ? toValue(root) : null;
}

function toValue(el: Element): unknown {
	switch (el.tagName) {
		case 'dict': {
			const out: Record<string, unknown> = {};
			const children = [...el.children];
			for (let i = 0; i + 1 < children.length; i += 2) {
				const key = children[i].textContent ?? '';
				if (children[i].tagName === 'key' && !UNSAFE_KEYS.has(key)) out[key] = toValue(children[i + 1]);
			}
			return out;
		}
		case 'array':
			return [...el.children].map(toValue);
		case 'string':
		case 'date':
		case 'data':
			return el.textContent ?? '';
		case 'integer':
			return parseInt(el.textContent ?? '', 10);
		case 'real':
			return parseFloat(el.textContent ?? '');
		case 'true':
			return true;
		case 'false':
			return false;
		default:
			return null;
	}
}
