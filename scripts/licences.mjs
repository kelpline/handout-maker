// The fonts' copyright lines, as the fonts themselves state them, and their licence texts. Used for NOTICE.md and
// for the notice at the top of main.js and of the web page, which carry the fonts inside them.
import { readFileSync } from 'node:fs';
export const FONTS = [
	['abril-fatface', 'Abril Fatface', 'Copyright (c) 2011, TypeTogether (www.type-together.com), with Reserved Font Names "Abril" and "Abril Fatface"'],
	['almendra', 'Almendra', "Copyright (c) 2011-2012, Ana Sanfelippo (anasanfe@gmail.com), with Reserved Font Name 'Almendra'"],
	['caveat', 'Caveat', 'Copyright 2014 The Caveat Project Authors (https://github.com/googlefonts/caveat)'],
	['cinzel', 'Cinzel', 'Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)'],
	['crimson-text', 'Crimson Text', 'Copyright 2010 The Crimson Text Project Authors (https://github.com/googlefonts/Crimson)'],
	['herr-von-muellerhoff', 'Herr Von Muellerhoff', 'Copyright (c) 2004 Alejandro Paul (sudtipos@sudtipos.com), with Reserved Font Name "Herr Von Mullerhoff"'],
	['homemade-apple', 'Homemade Apple', 'Copyright (c) 2010 by Font Diner, Inc. All rights reserved.'],
	['im-fell-english', 'IM Fell English', '(c) 2007 Igino Marini (www.iginomarini.com) With Reserved Font Name IM FELL English Roman'],
	['im-fell-english-sc', 'IM Fell English SC', '(c) 2007 Igino Marini (www.iginomarini.com) With Reserved Font Name IM FELL English SC'],
	['inter', 'Inter', 'Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter)'],
	['la-belle-aurore', 'La Belle Aurore', 'Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com)'],
	['league-gothic', 'League Gothic', 'Copyright 2020 The League Gothic Project Authors (https://github.com/theleagueof/league-gothic)'],
	['noto-sans-runic', 'Noto Sans Runic', 'Copyright 2022 The Noto Project Authors (https://github.com/notofonts/runic)'],
	['old-standard-tt', 'Old Standard TT', 'Copyright 2011 The Old Standard Project Authors (amkryukov@gmail.com)'],
	['orbitron', 'Orbitron', 'Copyright 2018 The Orbitron Project Authors (https://github.com/theleagueof/orbitron), with Reserved Font Name: "Orbitron".'],
	['permanent-marker', 'Permanent Marker', 'Copyright (c) 2010 by Font Diner, Inc. All rights reserved.'],
	['petit-formal-script', 'Petit Formal Script', 'Copyright (c) 2011, Pablo Impallari (www.impallari.com|impallari@gmail.com), Copyright (c) 2011, Brenda Gallo. (gbrenda1987@gmail.com), Copyright (c) 2011, Rodrigo Fuenzalida (www.rfuenzalida.com|hello@rfuenzalida.com), with Reserved Font Name Petit Formal Script.'],
	['pirata-one', 'Pirata One', "Copyright (c) 2012, Rodrigo Fuenzalida, Nicolas Massi (www.taip.com.ar / abc.taip.com.ar), with Reserved Font Name 'Pirata'"],
	['playfair-display', 'Playfair Display', 'Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display), with Reserved Font Name "Playfair Display".'],
	['reenie-beanie', 'Reenie Beanie', 'Copyright (c) 2010 Typeco. All rights reserved.'],
	['rye', 'Rye', 'Copyright (c) 2010 by Sorkin Type Co with Reserved Font Name Rye.'],
	['sancreek', 'Sancreek', 'Copyright (c) 2011 by vernon adams (vern@newtypography.co.uk), with Reserved Font Names "Sancreek"'],
	['share-tech-mono', 'Share Tech Mono', "Copyright (c) 2012, Carrois Type Design, Ralph du Carrois (post@carrois.com www.carrois.com), with Reserved Font Name 'Share'"],
	['special-elite', 'Special Elite', 'Copyright (c) 2010 by Brian J. Bonislawsky DBA Astigmatic (AOETI). All rights reserved.'],
	['uncial-antiqua', 'Uncial Antiqua', 'Copyright (c) 2011 by Brian J. Bonislawsky DBA Astigmatic (AOETI) (astigma@astigmatic.com), with Reserved Font Name "Uncial Antiqua"'],
	['unifrakturcook', 'UnifrakturCook', "Copyright (c) 2010 j. 'mach' wust with Reserved Font Name UnifrakturCook. Copyright (c) 2009 Peter Wiegel."],
	['vt323', 'VT323', 'Copyright 2011, The VT323 Project Authors (peter.hull@oikoi.com)'],
].map(([id, name, copyright]) => ({ id, name, copyright, apache: readFileSync(new URL(`../assets/fonts/${id}-LICENSE.txt`, import.meta.url), 'utf8').includes('Apache License') }));

const text = (id, from) => { const t = readFileSync(new URL(`../assets/fonts/${id}-LICENSE.txt`, import.meta.url), 'utf8').replace(/\r/g, ''); const at = t.search(from); if (at < 0) throw new Error('licence text not found in ' + id); return t.slice(at).trim(); };
export function banner() {
	const list = (a) => FONTS.filter((f) => f.apache === a).map((f) => `${f.name}: ${f.copyright}`).join('\n');
	const all = `Handout Maker. MIT License, Copyright (c) 2026 Kelpline. https://github.com/kelpline/handout-maker\n\nThis file contains fonts by other people, as the Latin or runic subsets published by Fontsource. They keep their own licences.\n\nUnder the SIL Open Font License 1.1:\n${list(false)}\n\nUnder the Apache License 2.0:\n${list(true)}\n\n${text('rye', /^SIL OPEN FONT LICENSE Version 1\.1/m)}\n\n${text('special-elite', /^\s*Apache License\s*$/m)}`;
	if (/\*\/|<\/script/i.test(all)) throw new Error('the notice would end the comment');
	return `/*!\n${all}\n*/`;
}
