// Sloped, slightly irregular field shorthand. Commands are individual pen strokes.
export const pen={
  a:'M7 6C5 3 1 6 1 9S4 14 7 6L7 11Q7 13 10 11',
  b:'M0 12C2 7 6 -2 4 0S1 9 1 12C4 2 9 4 6 10Q4 14 2 11',
  c:'M7 7C8 2 2 5 1 9S4 14 8 10',
  d:'M7 7C4 2 0 9 1 11S5 12 7 7L9 0Q4 17 10 10',
  e:'M1 9C7 8 7 5 5 5S0 9 1 11S5 13 8 10',
  f:'M0 11L5 2C10 -5 3 9 4 13Q4 19 1 17T4 12L7 11M0 6L8 5',
  g:'M7 7C5 1 -1 9 1 11S5 11 7 6Q5 21 0 17T9 11',
  h:'M1 12Q6 -4 3 0Q2 2 1 11Q9 0 6 10Q6 14 9 10',
  i:'M1 6Q4 4 3 7Q0 15 6 11M4 1L4 2',
  j:'M1 7Q6 2 4 9T0 17Q-5 17 6 10M4 1L4 2',
  k:'M1 12L5 0M2 9L8 5M4 8Q6 14 9 11',
  l:'M1 10Q7 2 4 0Q2 -1 1 8T6 10',
  m:'M1 5L0 12Q6 0 5 8L4 12Q11 0 10 8T13 11',
  n:'M2 5L1 12Q6 2 7 6L6 11Q7 13 10 10',
  o:'M7 7C5 2 1 7 1 10Q1 13 4 12Q7 11 6 6Q6 10 9 8',
  p:'M2 5L0 17M2 11C6 0 11 7 6 11Q5 13 3 11',
  q:'M7 7C5 2 1 7 1 10Q2 15 7 7L5 17',
  r:'M2 5L1 12Q6 2 7 6',
  s:'M0 10Q6 6 5 5Q1 7 5 10Q7 14 1 12',
  t:'M4 2L1 10Q0 15 6 10M0 6L7 5',
  u:'M2 5Q-1 13 2 12Q4 12 7 6Q5 15 10 10',
  v:'M1 5Q1 19 7 6Q7 8 10 7',
  w:'M1 5Q-1 18 6 6Q6 18 12 5Q12 8 13 7',
  x:'M1 6L6 12M7 6L0 12',
  y:'M2 5Q-1 17 7 6Q4 20 0 17T9 11',
  z:'M1 6Q8 3 6 6L1 12Q6 9 6 13Q6 19 0 17',
  '.':'M3 11L3 12',',':'M3 11L1 14',"'":'M3 0L2 4', '-':'M1 8L8 7',
  0:'M6 1C2 -1 -1 12 3 12S10 0 6 1',
  1:'M0 3L4 1L3 12',
  2:'M1 4C5 -5 12 2 0 12L8 12',3:'M1 3Q9 -2 7 3L4 6Q12 6 6 11Q3 13 0 11',
  4:'M7 1L0 8L8 8M6 4L5 12',5:'M9 1L3 1L1 6Q9 4 6 10Q4 13 0 11',
  6:'M8 0Q0 4 2 10Q4 15 7 10Q9 4 2 7',7:'M1 1L8 1L2 12M2 6L7 6',
  8:'M3 5C-2 -3 14 -1 4 5C-6 12 10 15 7 9Z',9:'M8 2C4 -1 1 1 1 5Q2 9 8 3Q4 12 1 12',
};

export function pencil(g,rand,message,x,y,scale,tilt=0,colour='#283d38'){
  g.save();g.translate(x,y);g.rotate(tilt);g.scale(scale,scale);
  g.strokeStyle=colour;g.lineJoin=g.lineCap='round';
  for(const ch of message){
    if(pen[ch]){
      g.save();g.translate(rand(-.22,.18),rand(-.68,.48));
      g.rotate(rand(-.076,.041));g.scale(rand(.93,1),rand(.92,1.03));
      g.transform(1,0,-.18,1,1,0);
      g.lineWidth=rand(.7,1.22);g.stroke(new Path2D(pen[ch]));g.restore();
    }
    g.translate('.,1iljft '.includes(ch)?5.36:'mw'.includes(ch)?12.8:'es'.includes(ch)?7:8.5,0);
  }
  g.restore();
}
