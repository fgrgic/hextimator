export type Tenant = { id: string; name: string; hex: string };

export const TENANTS: Tenant[] = [
	{ name: 'Highlighter & Co', hex: 'ffff00' },
	{ name: 'Radioactive Lime', hex: '00ff00' },
	{ name: 'Void Ventures', hex: '000000' },
	{ name: 'Blank Canvas', hex: 'ffffff' },
	{ name: 'Greyzone', hex: '808080' },
	{ name: 'Magenta Mania', hex: 'ff00ff' },
	{ name: 'Cyan Signal', hex: '00ffff' },
	{ name: 'Pure Blue Bank', hex: '0000ff' },
].map((t) => ({ ...t, id: t.hex }));

export const NEW_PARTNER_NAMES = [
	'Northwind',
	'Fjord Bank',
	'Parcel Post',
	'Kiln Studio',
	'Orbit Gym',
	'Mosaic Health',
	'Tidewater',
	'Ledger & Sons',
	'Bramble',
	'Quarry Labs',
];
