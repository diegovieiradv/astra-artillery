// Original Astra theatre scenery. These paths are decorative, not collision definitions.
const materials = {
  green_valley:   ['#344448','#426747','#80a551','#b6cd64','#66533f','#997451','#e4b66f','#e77a5d','#4d9294'],
  crystal_desert: ['#61434c','#9c624e','#e4a95e','#f4cf82','#834f49','#b67755','#f7c98a','#68b4ae','#527c91'],
  frozen_peaks:   ['#394864','#516b8a','#90c3db','#d8f6eb','#446482','#749cbb','#bee7ed','#8d65ad','#83cad9'],
  ember_lands:    ['#4a3547','#78505a','#9b675f','#d49a69','#603e49','#8b5553','#d48465','#f0684b','#d99065'],
  sky_kingdom:    ['#474461','#6c6490','#aaa1bd','#e4d8d6','#645970','#988395','#edcfa1','#e5a06c','#a5d7e1'],
  dark_citadel:   ['#45384e','#62526a','#8f8096','#bf9db4','#57445f','#796082','#c38d9c','#d997b0','#6a9091'],
};

function kit(palette) {
  const [ink,shade,crest,light,dark,body,bright,flag,water]=palette;
  const wrap = (x,y,size,flip,markup) => `<g transform="translate(${x} ${y}) scale(${flip ? -size : size} ${size})">${markup}</g>`;
  const line = (data,color=ink,w=3) => `<path d="${data}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const shape = (data,fill,width=3) => `<path d="${data}" fill="${fill}" stroke="${ink}" stroke-width="${width}" stroke-linejoin="round"/>`;
  const spot = (x,y,r,fill=light) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const pennant = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-6 0l3-139 8-2 3 141Z',body),
    shape('M5-137q23-11 65-1l-12 17 12 23q-38-11-62 1Z',flag),
    line('M10-130q24-8 52-3M13-105q15-6 34-2',bright,2),
    shape('m29-120 8-10 9 8-7 10Z',light,1.5),
    spot(0,-145,6,bright)
  ].join(''));
  const railing = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-71-26l158-9 1 9-158 11ZM-70-51l157-8 2 10-158 9Z',body),
    line('M-62-49 76-56m-131 33 132-8',bright,2),
    shape('M-71 3l-3-65 10-8 9 8-2 65ZM-18 1l-2-68 9-7 8 8-2 66ZM36 0l-2-69 9-7 8 6-2 69ZM85-2l-2-67 9-8 8 8-2 67Z',bright),
    line('M-69-34l9-1m43-3 9-1m44-2 10-2m39 0 11-2',dark,3),
    spot(-63,-48,2.5,dark)+spot(-11,-52,2.5,dark)+spot(42,-56,2.5,dark)+spot(92,-59,2.5,dark),
  ].join(''));
  const tower = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-86-7l11-40 49-9 68 4 37 39-11 15h-142Z',shade),
    shape('M-59-24l5-150 14-1-1 147ZM43-27l-7-144 16-6 8 149Z',dark),
    line('M-49-50l84-91m-79 4 87 90',ink,12)+line('M-49-50l84-91m-79 4 87 90',body,8),
    shape('M-73-154l148-3 4-18-148 3Z',body),
    shape('M-65-170l8-59 112-2 6 56Z',bright),
    shape('M-89-228l78-62 84 57 10 15-161 4Z',flag),
    line('M-68-226l56-47 72 51m-69-46 5 42m-16 0-10-26',bright,3),
    shape('M-23-183v-35h38v35Z',shade),
    line('M-4-214v28m-15-12h30m-57 20 2-32m88 31-3-34',dark,3),
    shape('M69-8l-4-152 8-2 5 150Z',dark),
    line('M60-19h24m-24-16h23m-25-19h24m-25-17h25m-26-18h25m-26-18h25m-26-16h25',bright,3),
    spot(-53,-160,3,ink)+spot(55,-161,3,ink),
  ].join(''));
  const ruins = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-101-3l5-31 18-7-2-53 14-9 1-42 14-15 11-30 29-13 31 3 25 17 17 27 21 9-2 75 18 14 3 44-29 16H-80Z',shade),
    shape('M-84-14l12-24 5-52 12-10 5-37 16-31 25-12 30 5 22 17 9 29 12 8v85l18 22h-42l-9-80-12-30-25-6-17 19-6 39v66Z',crest),
    shape('M-30-12v-53l6-47 21-25 24 8 12 35 4 80Z',dark,2),
    line('M-64-101l22 6m-11-44 19 11m-10 61-22 4m20 26-31 4m37-124 19 10m23-36-3 18m28-7-8 15m20 10-12 14m41-10-16 16m13 36-20 11m2 28 31-9',ink,2.6),
    shape('M-82-33q12-13 31-3l-8 13-30 2Zm17-95q13-13 34-4l-8 11-24 5Zm91-50 14 7 9 19-12-2-19-15ZM59-42q14-19 29-10l7 13-28 4Z',light,1.6),
    line('M57-51q-17 25-17 47m26-25q-9 11-17 10',flag,3)
  ].join(''));
  const palm = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-18 4q34-94 11-184l17-5Q44-94 6 8Z',body),
    line('M-7-146l18 2m-12 24 18 3m-19 21 22 3m-26 20h24m-31 24 24 1m-31 21 24 3',dark,3),
    shape('M1-176q-34-56-87-38-16 5-27 21 38-13 109 23-52-32-96 2-10 10-11 26 35-27 86-23-25 12-46 48 15 0 33-13 26-18 45-39 8 49 56 62 11 3 22 0-42-26-66-66 68 25 120 2-10-21-24-25-37-14-82 8 38-37 74-39-12-13-37-14-49-1-66 50Z',crest),
    line('M5-177Q-50-201-89-191m90 15Q-65-167-96-148m99-25q39-18 99-5m-95 2q26 34 61 49',light,4),
    spot(5,-174,6,dark)+spot(-9,-168,4,dark),
  ].join(''));
  const crystal = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-66-6l-9-77 19-27 26 20 12 62 7-132 28-39 24 42-8 117 27-53 30-10 10 45-26 48Z',crest),
    shape('m-18-29 7-131 28-39-9 151-10 29Zm51-11 27-53 30-10-17 69-18 18Z',light,2),
    line('M-64-92l16 68m60-159-3 118m56-22-11 31m37 11-15 24',bright,3),
    shape('M-80 1l12-28 36 3 20 21 38-15 59-6 23 26Z',shade,2.5),
    line('M-67-18l23 1m72 7 55-9',light,2)
  ].join(''));
  const lodge = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-101-4l13-98 146-17 43 39 4 78Z',body),
    shape('M-118-83l102-124 121 124-14 10-98-87-95 87Z',shade),
    shape('M-115-91l100-120 117 120-18 4-28-24-23-14-18-22-23-15-30 20-10 14-30 20-14 22Z',light,2.5),
    shape('M-24 0v-65l17-17 25 14 4 69Z',dark),
    shape('M-71-26l3-35 29-3 4 36Zm109-4 3-39 33 1 4 36Z',bright,2.5),
    line('M-67-46l28-3m-15-9v28m98-21h24m-11-16v32m-98-47 10-12m62 6 18 11',ink,2.5)
  ].join(''));
  const forge = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-111-4l20-52 27-18-8-50 32-9 14-47 56 4 5 48 33 11 10 41 27 25v47Z',shade),
    shape('M-89-12 8-23 81-13V-5H-89Zm56-85-12-40 19-43 56 4 5 48 10 31Z',body),
    shape('M-51-15v-36q15-37 48-37T43-50v35Z',dark),
    shape('M-37-17v-35q10-23 35-23 20 2 31 24v35Z',flag,2),
    line('M-81-41l21-11m-7 30 14-3m85-57 22 7m-4 30 27 14m-94-127 29 2m-37 14h40',ink,3),
    line('M-27-23q13-30 25-20 5-18 15-8',light,7),
    spot(-7,-147,5,flag)+spot(12,-147,4,flag)
  ].join(''));
  const balloon = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-129-77q1-58 54-84 51-21 121-16 67 9 89 49 22 37-13 62-49 31-141 24-76 1-90-35Z',bright),
    shape('M-110-75q25-1 62-21 51-27 82-72 32 5 55 20-24 39-72 65-32 18-85 28Z',flag,3),
    line('M-95-60q 117 23 206-22M-115-109q27-42 142-61M-53-40l24 25m100-33-29 33M-8-35l3 21',ink,3),
    shape('M-44-11l99-2-18 24-53 2Z',body,2.5),
    line('M-34-7l75-1M-23 1l59-1',light,2), spot(33,-4,2.4,light)
  ].join(''));
  const lantern = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-7 4l3-115q3-31 29-28l30 5-3 9-27-4q-18-1-19 18L7 4Z',dark),
    line('M46-126l1 21m-9-4h19',ink,3),
    shape('M30-100h34l-4 34H35Z',bright,3),
    shape('M37-94h20l-3 21H41Z',light,2),
    line('M47-94v21m-12-10h25m-91 82 16-5 11 6',ink,2.8),
    spot(48,-83,2.5,'#fff2c9')
  ].join(''));
  const fern = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-8 3q-23-12-42-11 1-27 38-22-9-22-7-35 26 4 34 31 8-20 27-27 8 12-4 35 17-10 29 1-7 21-50 28Z',crest,2),
    line('M-4 0q0-22-20-46M5-1 18-22 43-39M2 3q-15-18-31-22',light,2.4),
    spot(28,-15,3,flag)
  ].join(''));
  const rockery = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    shape('M-68 1l3-25 21-17 26 6 11-20 29-5 20 20 21 6 21 26-5 10Z',shade,2),
    shape('M-62-25l20-16 23 6-18 15Zm47-14 14-15 23-5 11 16-23 11ZM42-32l21-2 18 25-23-4Z',crest,1.7),
    line('M-47-32l14 2m24-13 17-8m42 22 9 1',light,2.8)
  ].join(''));
  const cluster = (x,y,size,flip=false) => wrap(x,y,size,flip,[
    line('M-30 0l0-16m23 17-3-23m28 20 3-17m16 16 4-12',shade,4),
    shape('M-39-17q6-11 15-11 10 0 11 12-15 1-26-1Zm21-6q7-13 17-10 8 3 8 12Zm30 6q5-10 14-10t10 10Zm18 3q8-8 15-5 5 2 6 8Z',flag,2),
    spot(-25,-23,2.5,light)+spot(-7,-28,2.4,light)+spot(24,-22,2.4,light)
  ].join(''));
  return { ink,shade,crest,light,dark,body,bright,flag,water,wrap,shape,line,spot,
    pennant,railing,tower,ruins,palm,crystal,lodge,forge,balloon,lantern,fern,rockery,cluster };
}

// Oversized lateral shapes frame the illustrated set like theatre wings, not a level collider.
// Their shared visual base is behind the bright ground seam. The center remains open.
function stageWing(region, variant, y, k) {
  const {ink,shade,crest,light,dark,body,bright,flag,water,wrap,shape,line,spot} = k;
  let art;
  if (region === 'green_valley') {
    art = [
      shape('M-73 17q110-30 143-111 23-70 9-193l-24-90 23-113 80-28 39 99-21 106q-7 87 26 162 52 97 138 154l-70 16q-115-51-154-81-7 68-65 94Z',body,4),
      shape('M-68 9q80-28 122-100 28-72 19-171l-23-101 31-117 35-21 39 102-21 100q10 194 83 248-58-20-102-59Q88-60 17 15Z',dark,2.5),
      shape('M-57-423q16-76 83-93 16-70 91-78 50-47 116-11 73-12 111 38 51 8 60 51 21 39-10 66-39 35-77 25-36 37-88 14-62 24-117-9-44 31-85 1-83 20-84-4Z',shade,3.6),
      shape('M-46-444q26-51 91-63 27-58 92-68 57-43 121 2 76-1 89 37 44 6 44 54-24 28-69 17-41 35-72 3-52 30-113 2-32 39-65 6-62 18-118 10Z',crest,2.7),
      line('M102-493q31-37 66-41m77-13q35 4 52 24m-261 19q20-26 53-35m-19 135q41 20 77-7m167-49q-21 21-57 22',light,6),
      line('M100-382q-37 160 12 266m49-279q-35 121-8 208m34 44q32 67 86 82m-176-64Q67-50-10-11',bright,6),
      line('M105-315q-16 46 9 73 15-48-9-73Zm29 32q-11 24 4 43',ink,3),
      line('M195-415q12 54-8 124m20-130q17 54 6 95m64-110q76 36 26 112',shade,6),
      shape('M194-374q-14-23-31-18 1 18 31 18m0 38q6-28 25-28-2 20-25 28m-7 29q-12-21-29-15 8 19 29 15m91-64q14-18 29-14-9 20-29 14m33 23q21-10 26 6-16 10-26-6',crest,2),
      spot(145,-448,5,flag)+spot(289,-483,6,flag)+spot(300,-476,5,flag),
    ].join('');
  } else if (region === 'crystal_desert') {
    art = [
      shape('M-70 20l18-421 70-49 77 12 33 89 61 35-7 68 50 82-25 52 90 119-139 19Z',shade,4),
      shape('M-68-9l28-376 66-31 64 14 22 57 55 38 7 65 38 76-27 41 64 102-116 16Z',body,3),
      shape('M-48-197q82-46 106-37 58-17 107 1l27 59-102-21-78 31-66 12Zm24-130q73-46 111-24l45 16 41 31-73-9-66 41-63 11Z',bright,2),
      line('M-34-370q56-42 93-26m-84 115q92-55 159-40m-170 99q105-52 176-32m-164 73q94-43 183-30m-158 66 102-32 69 24m-106 47 57-18 64 40',ink,4),
      line('M-20-311 37-327 85-324m-98 137 91-31m-61 108 81-34 47 6m-81 63 64-24 32 18',light,5),
      k.crystal(149,-11,.72,true),
    ].join('');
  } else if (region === 'frozen_peaks') {
    art = [
      shape('M-70 18l-2-315 54-54 18-119 65-31 68 76 13 66 52 98-13 53 17 92 66 113Z',shade,4),
      shape('M-68-163l65-129 20-142 46-56 36 68-18 87 56 79-15 88 39 113 48 49-117-5Z',crest,3),
      shape('M-67-22 0-137 31-262l64-69-13 102 32 34-19 85 36 95Z',light,3),
      line('M66-467l-19 66 7 42-24 72m94-80-23 42 37 57-16 63m50-16-4 62 31 63m-174-34 17-61m-40 113 39-41',bright,5),
      k.crystal(176,-1,.79,true),
    ].join('');
  } else if (region === 'ember_lands') {
    art = [
      shape('M-75 2l26-302 29-33 15-107 90-34 69 59-8 47 29 73-21 83 17 50 33 36 38 131Z',dark,4),
      shape('M-68-18l35-269 40-42 17-74 57-45 45 37-5 64 29 67-29 93 24 47 24 38 25 89-133 18Z',shade,4),
      shape('M-34-122-18-273l76-91 22-78 47 33-10 57 18 48-41 25-15 56-30 35-17 74Z',body,3),
      line('M78-443l-24 87-31 44-3 44-35 50-6 95m111-223-27 61 7 41-48 69m112-104-40 56-1 66 37 46m38-5-41 28 27 47',flag,7),
      line('M81-436l-16 75-28 34m-14 53-6 35m63-33 5 22-23 47m80 80-26 18',light,3.2),
      k.rockery(185,-6,.9,true)
    ].join('');
  } else if (region === 'sky_kingdom') {
    art = [
      shape('M-63 9l22-288 32-49 6-73 70-34 8-40 34 24 7 34 43 28-11 68 35 87-27 92 58 117Z',shade,4),
      shape('M-34-14l25-225 44-50 1-84 45-41 9-34 23 54 23 30-6 64 28 61-29 105 55 121Z',crest,3),
      shape('M-11-300l3-68 64-29 14-35 53 29 41 43-14 21-42-32-40-4-37 56Z',light,2.6),
      line('M-30-88Q48-49 118-114m-129-76q68 17 155-18m-163 92q57 19 129-48',dark,7),
      shape('M47-296l-12 68 27 74-18 102 14 16 18-96-12-86 14-83Z',water,2.3),
      line('M48-248l13 88-12 82m-54-42q25 12 53 7m28-16q21-6 39-25',light,3.6),
      k.lantern(150,-10,.92,true)
    ].join('');
  } else {
    art = [
      shape('M-72 18l15-416 32-34 5-102 52-35 86 32 24 43-15 116 32 56-7 114 33 50 26 151Z',dark,4),
      shape('M-58-26l22-352 42-37 11-96 47-31 49 27 8 58-27 111 27 69-12 98 33 101 19 61Z',shade,3),
      shape('M-24-426l8-31 49-23 63 5 39 38-15 25-33-26-58-4-42 26Zm6 119-7-28 38-20 59-9 39 26 17 20-46-14-61 18Zm-29 104 11-25 50-16 54-3 58 20-8 23-46-15-69 12Z',crest,2.6),
      line('M56-517v37m-18 32-18 25 19 27-16 28m47 16-24 30 11 30-20 26m-35 28 13 29-24 31 11 29m67-70 17 27-27 18 14 33',ink,3.5),
      line('M21-469 47-479 79-479m-43 74 12 18-8 21m-32-40 8 22-20 32',bright,5),
      k.lantern(152,-4,1,true),
    ].join('');
  }
  const mirrored=variant===1||variant===3;
  const size=[.92,.78,.83,.91,1.02][variant];
  return wrap(mirrored ? 1896 : 0, y+8,size,mirrored,`<g data-diorama-wing="${region}" opacity=".77">${art}</g>`);
}

// Near objects are at the OUTSIDE of the combat lane. Every stage has its own
// arrangement and repeating regional materials, while its collision grid stays in Phaser.
const sites={
  'green_valley':   [
    ['tower','ruins','railing','fern','cluster'],
    ['railing','tower','ruins','rockery','cluster'],
    ['ruins','tower','pennant','fern','rockery'],
    ['crystal','ruins','railing','fern','cluster'],
    ['ruins','ruins','pennant','fern','cluster'],
  ],
  'crystal_desert': [
    ['ruins','crystal','railing','rockery','cluster'],
    ['palm','palm','ruins','fern','rockery'],
    ['crystal','ruins','pennant','rockery','cluster'],
    ['ruins','railing','crystal','rockery','fern'],
    ['crystal','crystal','ruins','rockery','cluster'],
  ],
  'frozen_peaks':   [
    ['lodge','crystal','railing','rockery','fern'],
    ['crystal','lodge','pennant','rockery','fern'],
    ['crystal','crystal','ruins','rockery','cluster'],
    ['lodge','crystal','lantern','fern','rockery'],
    ['crystal','ruins','pennant','rockery','crystal'],
  ],
  'ember_lands':    [
    ['forge','rockery','railing','rockery','cluster'],
    ['crystal','forge','railing','rockery','cluster'],
    ['forge','ruins','lantern','rockery','crystal'],
    ['ruins','forge','pennant','rockery','cluster'],
    ['forge','forge','lantern','rockery','crystal'],
  ],
  'sky_kingdom':    [
    ['railing','tower','pennant','fern','cluster'],
    ['tower','ruins','railing','rockery','fern'],
    ['ruins','tower','lantern','rockery','fern'],
    ['tower','tower','pennant','fern','cluster'],
    ['ruins','ruins','railing','rockery','crystal'],
  ],
  'dark_citadel':   [
    ['ruins','lantern','railing','rockery','fern'],
    ['lantern','ruins','railing','fern','cluster'],
    ['forge','ruins','lantern','rockery','crystal'],
    ['crystal','ruins','lantern','rockery','cluster'],
    ['ruins','ruins','lantern','crystal','rockery'],
  ],
};

export function paintDiorama(region, variant, ground, rnd) {
  const k=kit(materials[region]);
  const {ink,shade,crest,light,dark,body,bright,flag,water,shape,line,spot}=k;
  const [left,right,middle,low,detail]=sites[region][variant];
  const size = [1.15,.89,1.12,1.07,1.26][variant];
  const leftX = [89,120,149,81,97][variant];
  const rightX = [1830,1785,1825,1739,1821][variant];
  const plantings = [
    [40,1.05],[148,.84],[267,.72],[337,.94],
    [1539,.76],[1630,.99],[1788,.83],[1894,1.08],
  ];
  const greenery=plantings.map(([x,scale],i)=>k[i%3===1?detail:low](x+rnd(-27,27),ground+rnd(-4,16),
    Math.min(scale, detail==='crystal' ? .69 : scale), i%2===1)).join('');
  const signplacements = [347,1569,413,1516,354];
  const attachments = region==='sky_kingdom' ? k.balloon(1345-variant*136,ground-397+(variant%2)*60,.92,variant%2===1) :
    region==='crystal_desert' && variant===1 ? k.palm(1523,ground-39,.59,true) :
    region==='green_valley' && variant===0 ? k.railing(1534,ground+5,.92,true)+k.pennant(292,ground-9,.78) :
    region==='dark_citadel' ? k.lantern(1423+variant*20,ground,.87,true) : k.pennant(1572,ground+6,.73,true);
  const rear =
    `${stageWing(region,variant,ground,k)}<g data-diorama="painted-props" opacity=".89">${k[left](leftX,ground+9,size)}${k[right](rightX,ground+11,size,true)}${k[middle](signplacements[variant],ground+10,(middle==='ruins'||middle==='crystal') ? .63 : .92,variant%2===1)}${attachments}${greenery}</g>`;
  let face='';
  const sectionId=region==='sky_kingdom'?'rope-and-dressed-stone':region==='green_valley'?'layered-moss-and-soil':region==='frozen_peaks'?'veins-of-ice':region==='ember_lands'?'basalt-strata':region==='crystal_desert'?'banded-sandstone':'rough-masonry';
  // The first pixel row is unchanged and unbroken. Every one of these faces lies *below* it.
  for(let x=-72;x<2030;x+=rnd(63,135)){
    const y=ground+rnd(32,48), w=rnd(63,125);
    const path=`M${x} ${y+9}l${Math.round(w*.29)} -13 ${Math.round(w*.53)} 1 ${Math.round(w*.18)} 20 -11 ${26+rnd(0,19)} -${Math.round(w*.59)} 4 -13 -14Z`;
    face+=shape(path,rnd(0,3)>1?body:dark,3);
    face+=line(`M${x+12} ${y+11}l18-9 ${Math.round(w*.38)} 1m${rnd(14,26)} 20l-19 9`,bright,3);
    if(rnd(0,2)===0) face+=line(`M${x+w-11} ${y+20}l-11 11 1 12`,
      region==='ember_lands'?flag:(region==='frozen_peaks'?water:ink),3);
  }
  for(let x=-43;x<1960;x+=rnd(60,138)){
    const y=ground+rnd(89,123);
    face+=shape(`M${x} ${y}l${rnd(16,41)}-10 37 7 7 18-28 14-26-5Z`,shade,2.5);
    face+=line(`M${x+11} ${y}l${rnd(14,30)}-7 12 2`,body,2.15);
  }
  const strata=
    `<g data-stage-material="${sectionId}">
      <path d="M0,${ground+37}Q259,${ground+48} 470,${ground+35}T896,${ground+40}T1433,${ground+33}T1920,${ground+31}V1080H0Z" fill="${dark}"/>
      <path d="M0,${ground+95}Q241,${ground+134} 477,${ground+111}T980,${ground+101}T1434,${ground+111}T1920,${ground+76}V1080H0Z" fill="${shade}" opacity=".72"/>
      ${face}
      <path d="M0,${ground+15}Q247,${ground+14} 452,${ground+23}T892,${ground+16}T1434,${ground+21}T1920,${ground+15}V${ground+29}Q1675,${ground+38} 1421,${ground+32}T935,${ground+32}T445,${ground+37}T0,${ground+31}Z" fill="${crest}"/>
      <path d="M0,${ground+2}H1920" stroke="${light}" stroke-width="4" opacity=".94"/>
      <path d="M0,${ground+8}H1920" stroke="${ink}" stroke-width="2" opacity=".68"/>
    </g>`;
  const distanceShore = region==='green_valley'
    ? `<path d="M-70,${ground-85}Q192,${ground-208} 462,${ground-136}Q637,${ground-95} 804,${ground-149}T1110,${ground-151}Q1537,${ground-65} 1990,${ground-197}V${ground+17}H-70Z" fill="${water}" opacity=".68"/>
       <path d="M40,${ground-58}q106,-26 202,-7m142,11q79,-14 120,-21m338,10q88,-28 154,-19m334,24q83,-19 153,-21m152,-35q92,-18 154,-21" fill="none" stroke="${light}" stroke-width="5" stroke-linecap="round" opacity=".52"/>`
    : '<!-- Region uses layered distant terrain; the near material is painted separately. -->';
  return { rear, strata, distanceShore };
}
