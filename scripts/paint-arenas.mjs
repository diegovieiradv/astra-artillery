// Regenerate the original Astra battle scenery: node scripts/paint-arenas.mjs
// Platforms live in Phaser; the backdrop never paints a false collision surface.
import { readFileSync, writeFileSync } from 'node:fs';
import { ARENAS } from '../src/game/maps/arenas.ts';

const designs = {
  green_valley:  ['#4d91c6','#ffe3a1','#fff0b5','#8dbca2','#416d80','#345f5a','#557541','#d2aa65','orchard'],
  crystal_desert:['#6963aa','#ffc488','#ffe193','#e7b891','#9f615c','#654451','#9b624b','#f3ad69','dunes'],
  frozen_peaks:  ['#4e75ad','#c9f1df','#e8fff0','#a6d6e0','#4b86a3','#375775','#466c89','#8ebed1','spires'],
  ember_lands:   ['#634359','#ffc07a','#fff2ac','#db906d','#80505a','#4e3b50','#5f4451','#f89a55','vents'],
  sky_kingdom:   ['#6656a0','#c8efef','#fff2c3','#b5b0ce','#7972ac','#4f5688','#665988','#f0c992','isles'],
  dark_citadel:  ['#45345b','#c68baa','#ffdbad','#947f9a','#655473','#463956','#504051','#cda272','towers'],
};
const markup = readFileSync(new URL('../src/game/data/levels.ts', import.meta.url), 'utf8');
const campaign = Array.from(markup.matchAll(/regionId: '([^']+)'[\s\S]*?arenaId: '((?:arena|boss)_\d+)'/g));
if (campaign.length !== 30 || new Set(campaign.map(x => x[2])).size !== 30) throw Error('Unexpected campaign inventory');

function paint(arena, region, serial) {
  const [sky,horizon,light,mist,far,near,turf,trim,theme] = designs[region];
  const boss = arena.id.startsWith('boss_');
  const rnd = (a,b) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return a + Math.floor(seed / 4294967296 * (b-a+1));
  };
  let seed = (serial * 18661 + 33) >>> 0;
  const ground = Math.min(arena.groundY, 940);
  const orbX = boss ? 960 : rnd(300,1580);
  const cloud = (x,y,s,alpha) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${alpha}"><path d="M-122,12Q-100,-41 -42,-24Q-18,-73 34,-49Q67,-49 86,-18Q141,-24 153,14Q124,38 39,35L-85,32Q-124,28 -122,12Z" fill="${light}"/><path d="M-114,21Q-22,44 143,19Q100,53 -48,53Q-101,50 -114,21Z" fill="${mist}"/></g>`;
  const ridges = (base, variation) => {
    let d = `M-40,${base+rnd(-50,20)}`;
    for(let x=100; x<=1990; x+=140){
      const y=base-rnd(8,variation);
      d+=` Q${x-67},${y-rnd(8,45)} ${x},${y+rnd(8,45)}`;
    }
    return d+' L1990,1080H-40Z';
  };
  function landmark(x,y,s) {
    let part;
    if(theme==='orchard'){
      part=`<path d="M-17,8Q-26,-57 -14,-123L18,-125Q5,-65 25,8Z" fill="#6f4b56"/><path d="M-110,-107Q-126,-146 -85,-160Q-90,-197 -57,-220Q-16,-253 27,-225Q69,-236 91,-192Q126,-149 89,-111Q49,-67 -9,-85Q-78,-68 -110,-107Z" fill="${near}"/><path d="M-98,-140Q-94,-184 -58,-186Q-28,-230 24,-208Q63,-211 82,-170Q53,-158 35,-177Q2,-157 -20,-171Q-63,-137 -98,-140Z" fill="${turf}"/><path d="M-61,-185Q-40,-211 -11,-205M39,-197Q63,-184 68,-177" fill="none" stroke="${trim}" stroke-width="6" stroke-linecap="round" opacity=".55"/>`;
    }else if(theme==='dunes'||theme==='spires'){
      part=`<path d="M-107,18L-73,-94 -46,-61 -51,14ZM-57,16L-8,-211 36,-168 68,12ZM49,15L84,-99 122,-124 144,12Z" fill="${near}"/><path d="M-57,16L-8,-211 1,7ZM49,15L122,-124 109,9Z" fill="${far}"/><path d="M-4,-189L25,-164M-67,-81L-52,-57M84,-79L113,-111" stroke="${light}" stroke-width="6" stroke-linecap="round" opacity=".75"/>`;
    }else if(theme==='vents'){
      part=`<path d="M-113,9L-61,-41 -31,-159 -7,-147 23,-161 53,-38 114,9Z" fill="${near}"/><path d="M-30,-146Q-4,-122 20,-150L30,-116 -1,-94 -6,-63 -32,-30 -15,-83 -16,-113Z" fill="${trim}"/><path d="M-44,-164Q-67,-197 -33,-207Q-28,-240 10,-232Q46,-222 35,-191Q17,-158 -44,-164Z" fill="${mist}" opacity=".73"/>`;
    }else if(theme==='isles'){
      part=`<path d="M-99,-113L-73,-143 69,-146 118,-112 73,-91 -10,23 -68,-58Z" fill="${near}"/><path d="M-100,-111L-74,-145 69,-146 119,-111Q40,-84 -99,-111Z" fill="${turf}"/><path d="M42,-106L64,-107L40,-2Q33,20 20,21Z" fill="${light}" opacity=".66"/><path d="M-30,-143L-30,-201 3,-227 35,-200 35,-145Z" fill="${far}"/>`;
    }else{
      part=`<path d="M-103,16V-124H-67V-158H-47V-132H-21V-199L5,-232 34,-199V-122H60V-145H79V-114H111V16Z" fill="${near}"/><path d="M-60,-31V-77Q-49,-98 -38,-77V-31ZM2,-105V-145Q10,-162 19,-145V-105ZM64,-26V-65Q76,-85 85,-65V-26Z" fill="${trim}" opacity=".8"/><path d="M-103,-114H-70M-13,-182H31M63,-106H109" stroke="${far}" stroke-width="8"/>`;
    }
    return `<g transform="translate(${x} ${y}) scale(${s})">${part}</g>`;
  }
  const sceneProps = boss
    ? landmark(960,ground+48,2.9)+landmark(180,ground,1.2)+landmark(1740,ground,1.2)
    : Array.from({length:5},(_,i)=>landmark(85+i*430+rnd(-45,45),ground+rnd(-95,30),rnd(72,146)/100)).join('');
  const clouds = Array.from({length:6},(_,i)=>cloud(i*375+rnd(-90,80),rnd(104,340),rnd(69,141)/100, i%2 ? '.70':'.86')).join('');
  const sparks = Array.from({length:28},()=>{const x=rnd(9,1910), y=rnd(52,ground-90),r=rnd(2,6);return `<circle cx="${x}" cy="${y}" r="${r}" fill="${light}" opacity="${rnd(18,55)/100}"/>`;}).join('');
  const pebbles = Array.from({length:26},(_,i)=>{const x=i*79+rnd(-25,25),y=rnd(17,120)+ground;return `<path d="M${x},${y}l${rnd(14,29)},-9 18,9 -13,13Z" fill="${i%2?trim:near}" opacity=".27"/>`;}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
<title>${arena.name.replaceAll('&','&amp;')}</title>
<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".73" stop-color="${horizon}"/><stop offset="1" stop-color="${mist}"/></linearGradient>
 <radialGradient id="orb"><stop stop-color="${light}" stop-opacity=".83"/><stop offset=".61" stop-color="${light}" stop-opacity=".25"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
 <linearGradient id="world-edge" x2="0" y2="1"><stop stop-color="${turf}"/><stop offset="1" stop-color="${near}"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#sky)"/>
<circle cx="${orbX}" cy="${boss?253:166}" r="${boss?390:250}" fill="url(#orb)"/>
<circle cx="${orbX}" cy="${boss?253:166}" r="${boss?88:69}" fill="${light}" opacity=".92"/>
${clouds}
<path d="${ridges(767,350)}" fill="${mist}"/>
<path d="${ridges(850,210)}" fill="${far}" opacity=".76"/>
<path d="${ridges(967,134)}" fill="${near}" opacity=".78"/>
<g opacity="${boss?.76:.68}">${sceneProps}</g>
${sparks}
<rect data-solid-ground="true" y="${ground}" width="1920" height="${1080-ground}" fill="url(#world-edge)"/>
<path d="M0,${ground+2}H1920" stroke="${light}" stroke-width="4" opacity=".7"/>
<path d="M0,${ground+11}H1920" stroke="${trim}" stroke-width="10"/>
<path d="M0,${ground+31}Q195,${ground+10} 360,${ground+32}T780,${ground+31}T1200,${ground+32}T1640,${ground+33}T1920,${ground+32}" fill="none" stroke="${near}" stroke-width="10" opacity=".65"/>
${pebbles}
</svg>\n`;
}

campaign.forEach(([, region, id], idx) => {
 const arena = ARENAS[id];
 if (!designs[region] || !arena) throw Error(`No visual or collision data for ${id}`);
 writeFileSync(new URL(`../public/maps/${id}_bg.svg`,import.meta.url), paint(arena,region,idx+1));
});
