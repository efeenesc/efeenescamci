import { describe, it, expect } from 'vitest';
import { parsePlist } from '#lib/services/plist.js';

const TM_THEME = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>name</key>
	<string>Sample</string>
	<key>settings</key>
	<array>
		<dict>
			<key>settings</key>
			<dict>
				<key>background</key>
				<string>#272822</string>
				<key>foreground</key>
				<string>#F8F8F2</string>
			</dict>
		</dict>
		<dict>
			<key>scope</key>
			<string>string</string>
			<key>settings</key>
			<dict>
				<key>foreground</key>
				<string>#E6DB74</string>
			</dict>
		</dict>
	</array>
	<key>semanticClass</key>
	<integer>2</integer>
	<key>dark</key>
	<true/>
</dict>
</plist>`;

describe('parsePlist', () => {
	it('converts a tmTheme into plain objects and arrays', () => {
		expect(parsePlist(TM_THEME)).toEqual({
			name: 'Sample',
			settings: [
				{ settings: { background: '#272822', foreground: '#F8F8F2' } },
				{ scope: 'string', settings: { foreground: '#E6DB74' } }
			],
			semanticClass: 2,
			dark: true
		});
	});

	it('ignores keys that could reach the prototype', () => {
		const parsed = parsePlist(
			'<plist><dict><key>__proto__</key><dict><key>polluted</key><true/></dict></dict></plist>'
		) as Record<string, unknown>;
		expect(Object.keys(parsed)).toEqual([]);
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
	});

	it('rejects malformed XML', () => {
		expect(() => parsePlist('<plist><dict>')).toThrow();
	});
});
