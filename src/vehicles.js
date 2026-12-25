// ── Planes and boats, drawn for each map's own time ───────────────
// Parts are [colour, path]; colour '' is a line only. Planes are seen from above, nose up, in a 100 box.
const oval=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const JET=[['body','M50 4Q57 10 57 28V38L94 60V68L57 58V76L69 86V92L50 87L31 92V86L43 76V58L6 68V60L43 38V28Q43 10 50 4Z']];
const BIGJET=[...JET,['wing','M22 46h8v18h-8ZM70 46h8v18h-8Z']];
const CESSNA=[['body','M50 12Q57 14 57 26V78L68 84V90H32V84L43 78V26Q43 14 50 12Z'],['wing','M6 32H94Q98 39 94 46H6Q2 39 6 32Z'],['','M34 10H66'],['ink','M46 22h8v7h-8Z']];
const COPTER=[['body','M50 24Q66 28 64 50Q62 60 54 62V86H63V92H37V86H46V62Q38 60 36 50Q34 28 50 24Z'],['ink','M43 32Q50 28 57 32V42H43Z'],['wing','M47 6H53V47H94V53H53V94H47V53H6V47H47Z','rotor 50 50'],['ink',oval(50,50,5)]];
const PLANE_ART={
  modern:{light:CESSNA,airliner:JET,heavy:BIGJET,copter:COPTER},
  pictorial:{ // 1926: biplanes, the three-engined airliner, the airship and the autogiro
    light:[['wing','M8 26H92Q97 34 92 42H8Q3 34 8 26Z'],['body','M50 8Q59 12 58 30L54 76H46L42 30Q41 12 50 8Z'],['wing','M30 74H70Q73 80 70 85H30Q27 80 30 74Z'],['','M36 8H64M24 27V41M76 27V41'],['ink',oval(50,36,4.5)]],
    airliner:[['body','M20 40Q10 26 18 30L20 34V26H28V34L42 34V20Q42 8 50 8Q58 8 58 20V34L72 34V26H80V34L96 40V50L58 52L54 76L70 84V90H30V84L46 76L42 52L4 50V40Z'],['','M15 25H33M67 25H85M38 7H62'],['ink','M45 20h10v7H45Z']],
    heavy:[['body','M50 2Q70 16 70 46Q68 72 55 86H45Q32 72 30 46Q30 16 50 2Z'],['wing','M36 74L18 94V80L32 64ZM64 74L82 94V80L68 64Z'],['','M50 2V86M40 8Q34 46 45 86M60 8Q66 46 55 86']],
    copter:[['body','M50 26Q60 30 58 48L54 80L68 86V92H32V86L46 80L42 48Q40 30 50 26Z'],['','M38 24H62'],['wing','M46 8H54V46H92V54H54V92H46V54H8V46H46Z','rotor 50 50'],['ink',oval(50,50,5)]]},
  survey:{ // 1801: a flapping machine, the balloon, a flying ship and the aerial screw
    light:[['wing','M48 36Q30 12 3 30Q14 33 13 45Q24 38 29 52Q39 44 47 56ZM52 36Q70 12 97 30Q86 33 87 45Q76 38 71 52Q61 44 53 56Z'],['body','M50 20Q57 30 54 66L64 86L50 79L36 86L46 66Q43 30 50 20Z'],['ink',oval(50,32,4)]],
    airliner:{upright:[['body','M50 6Q84 8 82 38Q80 56 60 70H40Q20 56 18 38Q16 8 50 6Z'],['wing','M50 6Q68 14 65 40Q63 58 55 70H45Q37 58 35 40Q32 14 50 6Z'],['','M20 46Q50 56 80 46M42 70L44 80M58 70L56 80'],['wood','M41 80H59L56 92H44Z']]},
    heavy:[['body',oval(24,32,17)+oval(76,32,17)+oval(24,70,17)+oval(76,70,17)],['','M34 40L46 48M66 40L54 48M34 62L46 56M66 62L54 56'],['wood','M50 8Q66 30 62 84H38Q34 30 50 8Z'],['wing','M50 30L68 58H50Z']],
    copter:{upright:[['body','M50 10Q86 18 80 30Q70 40 34 38Q62 34 62 28Q62 20 50 10ZM34 38Q14 46 26 56Q44 64 78 56Q56 54 48 50Q36 44 34 38Z','screw 50 33'],['','M50 8V84'],['wood','M22 74H78L70 88H30Z']]}},
  fifties:{ // the triple-tailed airliner, the first jets, a bubble-nosed helicopter
    light:[['body','M50 12Q58 16 57 30L53 76L68 82V88H32V82L47 76L43 30Q42 16 50 12Z'],['wing','M8 34H92V46H8Z'],['beak','M8 34h9v12H8ZM83 34h9v12h-9Z'],['','M36 10H64'],['glass','M45 24h10v8H45Z']],
    airliner:[['body','M50 4Q57 8 56 24V40L96 46V54L56 56L54 76L74 80V86H26V80L46 76L44 56L4 54V46L44 40V24Q43 8 50 4Z'],['wing','M22 36h7v12h-7ZM34 34h7v12h-7ZM59 34h7v12h-7ZM71 36h7v12h-7Z'],['','M19 35H32M31 33H44M56 33H69M68 35H81'],['beak','M24 74h6v18h-6ZM47 74h6v18h-6ZM70 74h6v18h-6Z'],['glass','M45 12h10v5H45Z']],
    heavy:[['body','M50 3Q57 9 57 24V36L92 70V78L57 60V76L72 88V93L50 86L28 93V88L43 76V60L8 78V70L43 36V24Q43 9 50 3Z'],['wing','M24 52q4-6 8 0v16h-8ZM68 52q4-6 8 0v16h-8Z'],['beak','M45 8h10v6H45Z']],
    copter:[['glass',oval(50,34,17)],['body','M38 46H62V60H38Z'],['','M46 60V88M54 60V88M46 66L54 74L46 82M36 88H64M32 30V60M68 30V60'],['body','M6 33H94V39H6Z','rotor 50 36'],['wing',oval(50,36,5)]]}};
// many helicopters send no category, so the type code is checked too (the Park Police fly Bell 412s)
const isCopter=a=>a.category==='A7'||/^(H47|H53|H60|H64|H160|H500|EC20|EC30|EC35|EC45|EC55|EC75|AS50|AS55|AS65|A109|A119|A139|A169|A189|B06|B212|B407|B412|B427|B429|B430|B505|R22|R44|R66|S76|S92|UH1|MD52|MD60|EXPL|BK17|V22)$/.test(a.t||'');
const planeArt=a=>PLANE_ART[LOOK][isCopter(a)?'copter':a.category==='A5'?'heavy':a.category==='A1'||a.category==='B1'||a.category==='B4'?'light':'airliner'];
const night=NIGHT||LOOK==='modern';
const PLANE_INK={
  modern:{line:'#10151c',body:'#f4f6fa',wing:'#cdd4de',ink:'#3a4350'},
  pictorial:{line:night?'#000':'#22160d',body:night?'#d9c9a4':'#fffaf0',wing:'#b4553f',ink:'#22160d'},
  survey:{line:night?'#000':'#2b1d14',body:night?'#c79f72':'#f1dcbc',wing:night?'#8a6841':'#a8472f',wood:night?'#5a4029':'#6f4e2f',ink:'#2b1d14'},
  fifties:{line:night?'#000':'#2f3a44',body:night?'#d7dfe2':'#eef3f4',wing:'#e2513d',beak:'#f08a3c',glass:'#7cc4f2',ink:'#22160d'}}[LOOK];
// a part's third word says how it moves ("rotor x y" or "screw x y") while the aircraft is flying
const paintParts=(parts,ink,width,flying)=>parts.map(([c,d,move])=>{const[how,x,y]=(move||'').split(' ');
  return`<path d="${d}" fill="${c&&ink[c]||'none'}" stroke="${ink.line}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${how&&flying?` class="${how}" style="transform-origin:${x}px ${y}px"`:''}/>`}).join('');
// balloons and the air screw stand upright, with a pennant trailing to show which way they're going
function planeSvg(a,s){
  const art=planeArt(a),way=Math.round(a.track??a.true_heading??0),w=130/s;
  const flying=!grounded(a); // blades stand still on the ground
  const body=art.upright?`${paintParts(art.upright,PLANE_INK,w,flying)}<path transform="rotate(${way} 50 50)" d="M50 96L42 116L50 110L58 116Z" fill="${PLANE_INK.wing}" stroke="${PLANE_INK.line}" stroke-width="${w}"/>`
    :`<g transform="rotate(${way} 50 50)">${paintParts(art,PLANE_INK,w,flying)}</g>`;
  return`<svg viewBox="0 0 100 100" width="${s}" height="${s}" overflow="visible">${body}</svg>`;
}

// Boats are seen side on, bow to the right, with the waterline near y = 12
const SHIP={white:{modern:'#f2f6ff',pictorial:'#fffaf0',survey:'#f1dcbc',fifties:'#fff6df'}[LOOK],red:'#c23a2b',blue:LOOK==='survey'?'#6f4e2f':LOOK==='modern'?'#35a6c9':'#2f5578',
  wood:LOOK==='survey'?'#6f4e2f':'#a8432c',sail:LOOK==='fifties'?'#e2513d':LOOK==='survey'?'#e8d4b0':'#fffaf0',gray:'#8d99a3',dark:'#3b3148',teal:'#2f8f8a',glass:night?'#ffd96a':'#2f5578'};
if(NIGHT){SHIP.white='#d9c9a4';SHIP.sail=LOOK==='fifties'?'#e2513d':'#d9c9a4'}
const panes=(x0,n,y)=>Array.from({length:n},(_,i)=>`M${x0+i*4} ${y}h2.400v2.800h-2.400Z`).join('');
const SLOOP=[['','M0 5V-19'],['white','M1.500 -18Q15 -7 15 3H1.500Z'],['sail','M-1.500 -14Q-11 -6 -13 3H-1.500Z'],['wood','M-16 5H17L11 12H-11Z'],['red','M0 -19L8 -17L0 -15Z']];
const TUG=[['white','M-4 -8H9V4H-4Z'],['red','M-11 -10H-6V4H-11Z'],['dark','M-11 -13H-6V-10H-11Z'],['glass',panes(-2,3,-5)],['red','M-16 3H18L15 12H-12Z'],['dark','M-16 3H18V5.500H-16Z']];
const SHIPS={
  modern:{sail:SLOOP,tug:TUG,
    ferry:[['white','M-15 3V-6H4L14 3Z'],['white','M-10 -6V-11H0L5 -6Z'],['glass','M-13 -3.500H6L9 0H-13ZM-8 -9.500H0L2 -7.500H-8Z'],['blue','M-18 3H19L14 12H-15Z'],['','M-4 -11V-16']],
    yacht:[['white','M-14 5L-12 0H-2L2 -5H6L8 0L20 5Q14 12 4 12H-14Z'],['glass','M0 0L3 -4H5.500L7 0Z'],['red','M-14 7H16L14 9H-14Z']],
    patrol:[['gray','M-8 4V-4H4L10 4Z'],['gray','M-4 -4V-10H2V-4Z'],['','M-1 -10V-18M-5 -15H3'],['glass',panes(-6,3,-1.5)],['gray','M-18 4H21L13 12H-15Z'],['red','M8 4H12L8 12H4Z']],
    cargo:[['white','M-16 -8H-9V4H-16Z'],['red','M-6 -3H1V4H-6Z'],['blue','M1 -3H8V4H1Z'],['teal','M8 -3H15V4H8Z'],['wood','M-2 -10H5V-3H-2Z'],['glass',panes(-14.5,2,-5)],['dark','M-19 4H20L17 12H-16Z']]},
  pictorial:{sail:SLOOP,tug:TUG, // steamers and launches of the 1920s
    ferry:[['white','M-13 -4H11V4H-13Z'],['white','M-8 -10H6V-4H-8Z'],['red','M-3 -18H3V-10H-3Z'],['dark','M-3 -20H3V-18H-3Z'],['glass',panes(-11,6,-1.5)],['white','M-17 4H19L13 12H-13Z'],['red','M-8 8a7 7 0 0 1 14 0Z'],['','M-1 8V1M-1 8L-6 3M-1 8L4 3']],
    yacht:[['wood','M-10 4V-4H4L8 4Z'],['white','M-12 -4H6V-6H-12Z'],['glass',panes(-8,3,-2)],['white','M-16 4H20L13 12H-13Z'],['','M-14 4V-10'],['red','M-14 -10H-8L-14 -7Z']],
    patrol:[['gray','M-9 4V-2H8V4Z'],['gray','M-6 -2V-9H-2V-2ZM1 -2V-9H5V-2Z'],['dark','M-6 -11H-2V-9H-6ZM1 -11H5V-9H1Z'],['','M11 -1H18M11 4V-1M-12 4V-17M-15 -12H-9'],['gray','M-19 4H21L17 12H-16Z']],
    cargo:[['white','M-12 -5H-3V4H-12Z'],['red','M-9 -14H-5V-5H-9Z'],['','M6 4V-14M6 -12L15 2M6 -12L-2 -4'],['wood','M2 0H14V4H2Z'],['dark','M-19 4H20L17 12H-16Z'],['red','M-18 9H18L17 12H-16Z']]},
  survey:{ // under sail and oar
    sail:SLOOP,
    ferry:[['','M-10 4V-18M1 4V-21M12 4V-15M13 3L21 -3'],['sail','M-15 -14Q-10 -12 -5 -14Q-7 -8 -5 -3Q-10 -5 -15 -3Q-12 -9 -15 -14ZM-4 -18Q2 -15 7 -18Q5 -9 7 -2Q2 -4 -4 -2Q0 -10 -4 -18ZM8 -12Q13 -10 16 -12Q14 -7 16 -2Q12 -4 8 -2Q11 -7 8 -12Z'],['red','M1 -21L8 -19.500L1 -18Z'],['wood','M-18 1H-10L-8 4H19L13 12H-13Z'],['white','M-13 7H14L13 9H-12.5Z']],
    yacht:[['','M-4 6L-14 15M7 6L-2 15'],['wing','M-3 4V-3Q0 -6 3 -3V4Z'],['white',oval(0,-8,3)],['dark','M-3 -10Q0 -15 3 -10Z'],['wood','M-17 3Q0 8 17 3L12 12H-12Z']],
    tug:[['','M-4 4V-17M-4 -15L12 2M14 -6L19 15'],['sail','M-3 -14Q4 -9 9 -2Q3 -4 -3 -2Z'],['wood','M2 -1H13V4H2Z'],['wood','M-19 4H19V11H-19Z'],['','M-19 7.500H19']],
    patrol:[['','M-9 4V-19M6 4V-19'],['sail','M-15 -15Q-9 -13 -3 -15Q-5 -9 -3 -4Q-9 -6 -15 -4Q-12 -10 -15 -15ZM0 -15Q6 -13 12 -15Q10 -9 12 -4Q6 -6 0 -4Q3 -10 0 -15Z'],['red','M-9 -19H-1L-9 -16ZM6 -19H14L6 -16Z'],['wood','M-19 2H20L14 12H-14Z'],['white','M-16 4.500H17L15.5 7.500H-15Z'],['dark',panes(-13,7,4.8)]],
    cargo:[['','M-7 4V-18M8 4V-16'],['sail','M-13 -14Q-7 -12 -1 -14Q-3 -8 -1 -2Q-7 -4 -13 -2Q-10 -8 -13 -14ZM2 -12Q8 -10 14 -12Q12 -7 14 -2Q8 -4 2 -2Q5 -7 2 -12Z'],['wood','M-18 1Q-10 6 0 4H18Q16 12 8 12H-12Q-18 8 -18 1Z']]},
  fifties:{sail:SLOOP,tug:TUG, // chrome, fins and two-tone paint
    ferry:[['white','M-15 4V-2Q-15 -6 -10 -6H8Q15 -5 17 4Z'],['white','M-8 -6Q-8 -11 -3 -11H3Q7 -10 8 -6Z'],['red','M-5 -11L-8 -18H-1L1 -11Z'],['glass',panes(-12,6,-2.5)],['teal','M-18 4H19Q17 12 10 12H-14Z'],['','M-17 7H17']],
    yacht:[['teal','M-17 -2L-10 3H6L20 5Q14 12 4 12H-15Z'],['white','M-14 6H17L14 9H-14Z'],['glass','M1 3L5 -3H8L9 3Z'],['red','M-17 -2L-11 -6L-9 3Z'],['','M-6 3Q-4 -2 0 3']],
    patrol:[['white','M-8 4V-4H5L10 4Z'],['white','M-3 -4V-9H3V-4Z'],['','M0 -9V-18M-4 -14H4'],['glass',panes(-4,3,-1.5)],['white','M-17 4H20L12 12H-14Z'],['red','M7 4H11L7 12H3Z'],['blue','M12 4H14L10 12H8Z']],
    cargo:[['white','M-15 -8H-8V4H-15Z'],['red','M-4 -3H3V4H-4Z'],['teal','M3 -3H10V4H3Z'],['wood','M10 0H15V4H10Z'],['glass',panes(-13.5,2,-5)],['dark','M-19 4H20L17 12H-16Z']]}}[LOOK];
SHIP.wing=SHIP.wood;
