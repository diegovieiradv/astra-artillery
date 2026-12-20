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

// Each chapter has a different distant silhouette, secondary detail, and weather pass.
// All vignettes are painted into the far layers; the glowing ground seam is the
// only solid boundary drawn by the background. Phaser owns every other collider.
const chapters = {
  arena_1:  ['brook',    'mill',      'day'],      arena_2:  ['cliff',    'birds',    'wind'],
  arena_3:  ['arch',     'birds',     'gold'],     arena_4:  ['garden',   'falls',    'gold'],
  boss_1:   ['sanctum',  'garden',    'bloom'],
  arena_5:  ['cliff',    'arch',      'gold'],     arena_6:  ['oasis',    'birds',    'day'],
  arena_7:  ['garden',   'arch',      'bloom'],    arena_8:  ['cliff',    'garden',   'dust'],
  boss_2:   ['monolith', 'garden',    'dust'],
  arena_9:  ['icewall',  'pines',     'snow'],     arena_10: ['pines',    'falls',    'wind'],
  arena_11: ['icewall',  'garden',    'twilight'], arena_12: ['pines',    'monolith', 'aurora'],
  boss_3:   ['icewall',  'monolith',  'aurora'],
  arena_13: ['vents',    'arch',      'ashes'],    arena_14: ['magma',    'falls',    'ashes'],
  arena_15: ['bastion',  'vents',     'gold'],     arena_16: ['caldera',  'garden',   'ashes'],
  boss_4:   ['caldera',  'bastion',   'bloom'],
  arena_17: ['isles',    'falls',     'day'],      arena_18: ['isles',    'birds',    'storm'],
  arena_19: ['palace',   'isles',     'gold'],     arena_20: ['palace',   'arch',     'wind'],
  boss_5:   ['palace',   'falls',     'storm'],
  arena_21: ['bastion',  'monolith',  'twilight'], arena_22: ['arch',     'bastion',  'eclipse'],
  arena_23: ['machine',  'bastion',   'ashes'],    arena_24: ['monolith', 'machine',  'eclipse'],
  boss_6:   ['sanctum',  'monolith',  'eclipse'],
};

const weatherTints = {
  wind: '#fbd6b0', gold: '#ffd385', bloom: '#ffe8af', dust: '#e69b5c',
  snow: '#afe9f4', aurora: '#8de7dc', twilight: '#a79ad2',
  ashes: '#e78066', storm: '#95a3db', eclipse: '#e88db2',
};

function sigil(kind, [light, mist, far, near, turf, trim]) {
  switch (kind) {
    case 'brook': return `
      <path d="M52,-60C-92,-42 -146,36 -53,66S239,118 127,184L31,237H-166C-14,159 23,146 -92,114S-203,28 52,-60Z" fill="${mist}"/>
      <path d="M14,-45C-148,26 -138,74 -22,94S104,141 67,166M-67,93l79,20m-30,72 42,-12" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" opacity=".47"/>`;
    case 'falls':
    case 'magma': return `
      <path d="M-138,-58c69,-43 131,-60 251,-38l42,109 -66,159H-96l-42,-110Z" fill="${far}"/>
      <path d="M-34,-83q34,-7 62,-1l-13,48 17,62 -9,43 49,98H-71l19,-69 5,-86 12,-23Z" fill="${kind === 'magma' ? trim : mist}"/>
      <path d="M-5,-67 -16,5 -17,80 24,154M11,3 7,62 35,108" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round" opacity=".61"/>`;
    case 'mill': return `
      <path d="M-105,14q44,-25 121,-18h90L-20,-95H-72Z" fill="${far}"/>
      <path d="M-54,6 -38,-79 22,-79 31,10ZM-51,-74 -9,-118 33,-73Z" fill="${near}"/>
      <path d="M-9,-92l-38,-48m38,48 49,-37m-49,37 38,51m-38,-51 -47,40" fill="none" stroke="${trim}" stroke-width="12" stroke-linecap="round"/>
      <circle cx="-9" cy="-92" r="8" fill="${light}"/>`;
    case 'birds': return `
      <path d="M-130,-30q14,-13 26,0 10,-12 24,-5m28,-43q14,-10 24,3 13,-13 26,-6m31,34q12,-12 26,1 11,-12 25,-7" fill="none" stroke="${near}" stroke-width="5" stroke-linecap="round"/>`;
    case 'cliff':
    case 'icewall':
    case 'caldera': {
      const ridge = kind === 'icewall' ? 'M-205,24 -152,-90 -99,-141 -49,-109 23,-219 65,-153 96,-159 150,-97 213,22Z' :
        kind === 'caldera' ? 'M-211,24 -151,-34 -91,-155 -29,-106 17,-117 53,-159 111,-118 151,-23 215,24Z' :
        'M-211,24 -182,-74 -110,-84 -83,-154 -32,-158 5,-77 83,-70 104,-123 155,-110 186,-19 211,24Z';
      return `<path d="${ridge}" fill="${far}"/>
        <path d="M-153,8 -120,-79 -82,-106 -44,-96 -80,-43 -97,5ZM14,-166 50,-132 58,-78 94,-55 111,5 9,16ZM121,-53 156,-21 173,14 120,20Z" fill="${near}" opacity=".66"/>
        <path d="M-167,-52 -118,-81 -73,-79M-47,-86 -23,-115 4,-95m83,32 48,-25 22,18" fill="none" stroke="${kind === 'icewall' ? light : trim}" stroke-width="10" stroke-linecap="round" opacity=".6"/>`;
    }
    case 'arch': return `
      <path d="M-172,18 -125,-94Q-89,-145 -16,-141 93,-154 149,-78L175,20H111L90,-63Q54,-113 3,-104 -59,-102 -89,-47L-110,20Z" fill="${far}"/>
      <path d="M-128,-59Q-93,-129 -10,-128 74,-138 125,-86M-71,-114l16,18m102,-30 -7,22" fill="none" stroke="${trim}" stroke-width="9" stroke-linecap="round" opacity=".69"/>`;
    case 'garden':
    case 'monolith': return `
      <path d="M-112,18 -96,-61 -75,-94 -52,-51 -50,17ZM-44,19 -34,-151 8,-205 44,-152 57,18ZM56,16 76,-72 111,-105 133,-52 137,15Z" fill="${far}"/>
      <path d="M-44,19 -33,-151 8,-205 -10,15ZM56,16 76,-72 111,-105 100,-2Z" fill="${near}" opacity=".53"/>
      <path d="M8,-186L27,-148M-79,-78l16,29m160,-42 19,29" stroke="${light}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".7"/>`;
    case 'oasis': return `
      <ellipse cx="0" cy="-12" rx="171" ry="32" fill="${mist}"/>
      <path d="M-129,-11q37,11 82,6t122,-2m-97,14q45,7 98,-3" fill="none" stroke="${light}" stroke-width="6" stroke-linecap="round" opacity=".61"/>
      <path d="M-106,-23q7,-38 3,-69m180,69q-8,-52 -1,-76" fill="none" stroke="${near}" stroke-width="11"/>
      <path d="M-107,-85q-19,-28 -54,-4 31,-2 47,12 -9,-31 30,-29l-11,19 37,9-38,3Zm184,-14q-22,-25 -46,-6l38,16q10,-31 40,-31l-22,22 35,4-43,11Z" fill="${turf}"/>`;
    case 'pines': return `
      <path d="M-167,13 -125,-40 -143,-39 -103,-99 -118,-88 -80,-167 -42,-84 -53,-88 -16,-36 -36,-43 5,13Z M-5,17 30,-31 15,-29 47,-74 33,-71 76,-140 116,-69 100,-73 133,-31 120,-36 149,17Z" fill="${far}"/>
      <path d="M-109,-105l29,-62 27,61 -27,-15ZM55,-104l21,-36 20,36 -20,-12Z" fill="${light}" opacity=".46"/>`;
    case 'vents': return `
      <path d="M-37,-28Q-87,-63 -65,-87 -22,-122 -57,-172 12,-151 -4,-113 -25,-82 11,-51M35,-39q-37,-34 -16,-55 26,-21 6,-45 51,21 28,57 -10,14 20,36" fill="none" stroke="${mist}" stroke-width="21" stroke-linecap="round" opacity=".5"/>`;
    case 'isles': return `
      <path d="M-151,-36 -97,-56 97,-61 158,-36 104,7 22,61 -55,33 -117,19Z" fill="${far}"/>
      <path d="M-151,-36 -93,-56 94,-57 157,-37Q24,-18 -151,-36Z" fill="${turf}"/>
      <path d="M51,-35l14,-1 -6,52 -25,60 4,-35 9,-44Z" fill="${light}" opacity=".68"/>`;
    case 'palace':
    case 'bastion':
    case 'sanctum': {
      const profile = kind === 'palace' ? 'M-152,20V-54h35v-55l27,-40 28,40v42h37v-81l26,-43 29,43v82h36v-48l31,-40 31,44v52h35v78Z' :
        kind === 'sanctum' ? 'M-161,20v-74l37,-27 23,-42 29,45v17h33v-44l40,-64 42,66v43h32v-40l26,-35 30,42v37h33v76Z' :
        'M-173,20V-80h35v-26h22v25h25v-27h20v39h41v-49h22v-21h25v21h22v47h43v-37h24v27h26v-27h23v28h22v100Z';
      return `<path d="${profile}" fill="${near}"/>
        <path d="M-136,-39h28m-15,-19v35m20,-13v-25m78,17h49m73,1h37m-23,-36v26M-45,15v-41q42,-53 86,0v41" stroke="${trim}" fill="none" stroke-width="7" stroke-linecap="round" opacity=".65"/>`;
    }
    case 'machine': return `
      <path d="M-132,24h65v-109h35v-32h38v31h38v110h85v22h-261Z" fill="${near}"/>
      <circle cx="-9" cy="-42" r="31" fill="none" stroke="${mist}" stroke-width="14"/>
      <path d="M-9,-82v81m-40,-41h80M-88,8V-50h-32m181,63v-52h47" stroke="${trim}" fill="none" stroke-width="7" stroke-linecap="round" opacity=".65"/>`;
    default: throw Error(`Unknown painted motif: ${kind}`);
  }
}

function paint(arena, region, serial) {
  const [sky,horizon,light,mist,far,near,turf,trim,theme] = designs[region];
  const [primary, secondary, weather] = chapters[arena.id];
  const tint = weatherTints[weather] ?? horizon;
  const variant = (serial - 1) % 5;
  const boss = arena.id.startsWith('boss_');
  const rnd = (a,b) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return a + Math.floor(seed / 4294967296 * (b-a+1));
  };
  let seed = (serial * 18661 + 33) >>> 0;
  const ground = Math.min(arena.groundY, 940);
  const orbX = boss ? 960 : [480, 1350, 830, 1560, 930][variant];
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
  const shades = [light, mist, far, near, turf, trim];
  const distant = (kind, x, y, scale, opacity) =>
    `<g transform="translate(${x} ${y}) scale(${scale})" opacity="${opacity}">${sigil(kind, shades)}</g>`;
  const featureX = boss ? 960 : [930, 580, 1240, 965, 1080][variant];
  const terrainY = ground - [178, 151, 191, 172, 171][variant];
  const weatherLayer = weather === 'aurora' || weather === 'storm' || weather === 'wind'
    ? `<path d="M-80,${weather === 'aurora' ? 330 : 235}Q490,57 937,214T2020,153" stroke="${tint}" stroke-width="${weather === 'aurora' ? 61 : 23}" opacity=".33" fill="none" stroke-linecap="round"/>
       <path d="M-80,321Q480,106 936,247T2008,173" stroke="${light}" stroke-width="10" opacity=".29" fill="none" stroke-linecap="round"/>`
    : weather === 'dust' || weather === 'ashes'
    ? `<path d="M-30,371Q458,208 946,343T1988,279M-40,420Q442,282 924,405T1999,372" stroke="${tint}" stroke-width="34" opacity=".25" fill="none" stroke-linecap="round"/>`
    : '';
  const softBands = Array.from({ length: 3 }, (_, n) =>
    `<path d="M-40,${455+n*63}Q349,${414+n*67} 785,${452+n*65}T1940,${438+n*67}" fill="none" stroke="${light}" stroke-width="${24+n*17}" opacity="${(.09+n*.02).toFixed(2)}"/>`).join('');
  const vignette = distant(primary, featureX, terrainY, boss ? 2.06 : 1.61, '.67') +
    (secondary === 'birds' ? distant(secondary, featureX > 960 ? 450 : 1390, 275, 1.75, '.38') :
      distant(secondary, featureX > 960 ? 393 : 1527, ground - (secondary === 'falls' ? 250 : 155), boss ? 1.49 : 1.26, '.58'));
  const grassTufts = Array.from({ length: 42 }, (_, n) => {
    const x = n*47 + rnd(-10,9), y = ground+rnd(17,26), h = rnd(3,15);
    return `<path d="M${x-7},${y+2}q2,-${h} 7,-${h}l1,${h}q3,-${h+3} 8,-${h-1}l-4,${h+1}Z" fill="${n%3 ? near : light}" opacity="${n%3 ? '.48' : '.31'}"/>`;
  }).join('');
  const sceneProps = boss
    ? landmark(145,ground,1.48)+landmark(1739,ground,1.57)
    : Array.from({length:5},(_,i)=>landmark(80+i*438+rnd(-42,43),ground+rnd(-40,24),rnd(62,107)/100)).join('');
  const clouds = Array.from({length:6},(_,i)=>cloud(i*375+rnd(-90,80),rnd(104,340),rnd(69,141)/100, i%2 ? '.70':'.86')).join('');
  const sparks = Array.from({length:28},()=>{const x=rnd(9,1910), y=rnd(52,ground-90),r=rnd(2,6);return `<circle cx="${x}" cy="${y}" r="${r}" fill="${light}" opacity="${rnd(18,55)/100}"/>`;}).join('');
  const pebbles = Array.from({length:26},(_,i)=>{const x=i*79+rnd(-25,25),y=rnd(17,120)+ground;return `<path d="M${x},${y}l${rnd(14,29)},-9 18,9 -13,13Z" fill="${i%2?trim:near}" opacity=".27"/>`;}).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
<title>${arena.name.replaceAll('&','&amp;')}</title>
<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".73" stop-color="${tint}"/><stop offset="1" stop-color="${mist}"/></linearGradient>
 <radialGradient id="orb"><stop stop-color="${light}" stop-opacity=".83"/><stop offset=".61" stop-color="${light}" stop-opacity=".25"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
 <radialGradient id="edge-shade"><stop offset=".52" stop-color="${near}" stop-opacity="0"/><stop offset="1" stop-color="${near}" stop-opacity=".3"/></radialGradient>
 <linearGradient id="world-edge" x2="0" y2="1"><stop stop-color="${turf}"/><stop offset="1" stop-color="${near}"/></linearGradient>
</defs>
<rect width="1920" height="1080" fill="url(#sky)"/>
<circle cx="${orbX}" cy="${boss?253:166}" r="${boss?390:250}" fill="url(#orb)"/>
<circle cx="${orbX}" cy="${boss?253:166}" r="${boss?88:69}" fill="${light}" opacity=".92"/>
${weather === 'eclipse' ? `<circle cx="${orbX-15}" cy="${boss?241:155}" r="${boss?83:64}" fill="${sky}"/>` : ''}
${weatherLayer}
${softBands}
${clouds}
<path d="${ridges(767,350)}" fill="${mist}"/>
<path d="${ridges(850,210)}" fill="${far}" opacity=".76"/>
<g data-background-vignette="${primary}-${secondary}">${vignette}</g>
<path d="${ridges(967,134)}" fill="${near}" opacity=".78"/>
<g opacity="${boss?.58:.49}">${sceneProps}</g>
${sparks}
<rect width="1920" height="1080" fill="url(#edge-shade)"/>
<rect data-solid-ground="true" y="${ground}" width="1920" height="${1080-ground}" fill="url(#world-edge)"/>
<path d="M0,${ground+2}H1920" stroke="${light}" stroke-width="4" opacity=".7"/>
<path d="M0,${ground+11}H1920" stroke="${trim}" stroke-width="10"/>
<path d="M0,${ground+31}Q195,${ground+10} 360,${ground+32}T780,${ground+31}T1200,${ground+32}T1640,${ground+33}T1920,${ground+32}" fill="none" stroke="${near}" stroke-width="10" opacity=".65"/>
${grassTufts}
${pebbles}
</svg>\n`;
}

campaign.forEach(([, region, id], idx) => {
 const arena = ARENAS[id];
 if (!designs[region] || !arena || !chapters[id]) throw Error(`No visual or collision data for ${id}`);
 writeFileSync(new URL(`../public/maps/${id}_bg.svg`,import.meta.url), paint(arena,region,idx+1));
});
