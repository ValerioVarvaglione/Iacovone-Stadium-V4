// Indicative positions derived from the editable stadium parameters. These are
// stable viewer IDs, not official ticket or seat numbers.
const TIERS=[
  {code:'L',rows:17,length:119,width:81,radius:12,rise:.39,startY:1.7,step:1.32},
  {code:'U',rows:12,length:158,width:118,radius:18,rise:.52,startY:11.8,step:1.30},
];

function roundedContour(length,width,radius){
  const points=[];
  for(const [cx,cz,start] of [
    [length/2-radius,width/2-radius,0],
    [-length/2+radius,width/2-radius,90],
    [-length/2+radius,-width/2+radius,180],
    [length/2-radius,-width/2+radius,270],
  ]){
    for(let i=0;i<=10;i++){
      const angle=(start+i*9)*Math.PI/180;
      points.push([cx+radius*Math.cos(angle),cz+radius*Math.sin(angle)]);
    }
  }
  return points;
}

function sectorFor(x,z,length,width){
  if(Math.abs(x)/(length/2)>Math.abs(z)/(width/2))return x>0?'north':'south';
  return z>0?'east':'west';
}

export function createSeatLayout(spacing=.9){
  const seats=[];
  for(const tier of TIERS){
    for(let row=0;row<tier.rows;row++){
      const length=tier.length+(2*row+1)*tier.step;
      const width=tier.width+(2*row+1)*tier.step;
      const radius=tier.radius+row*.13;
      const contour=roundedContour(length,width,radius);
      let seatIndex=0;
      for(let edge=0;edge<contour.length;edge++){
        const [ax,az]=contour[edge], [bx,bz]=contour[(edge+1)%contour.length];
        const distance=Math.hypot(bx-ax,bz-az);
        const count=Math.max(1,Math.floor(distance/spacing));
        for(let i=0;i<count;i++){
          const t=(i+.5)/count,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
          const sector=sectorFor(x,z,length,width);
          // Aisles remain visible as a regular break in the repeated seats.
          const aisle=(sector==='west'||sector==='east')
            ? Math.abs(x)<.68||Math.abs(Math.abs(x)-20)<.68||Math.abs(Math.abs(x)-40)<.68
            : Math.abs(z)<.68||Math.abs(Math.abs(z)-15)<.68;
          if(aisle)continue;
          const y=tier.startY+row*tier.rise+tier.rise*.40+.16;
          const id=`${tier.code}-${String(row).padStart(2,'0')}-${String(seatIndex).padStart(4,'0')}`;
          seats.push({id,tier:tier.code,row,index:seatIndex,sector,
            color:sector==='west'||sector==='north'?'red':'blue',x,y,z,yaw:Math.atan2(x,z)});
          seatIndex++;
        }
      }
    }
  }
  return seats;
}

export function representativeSeat(seats,sector){
  const candidates=seats.filter(seat=>seat.sector===sector&&seat.tier==='L'&&seat.row===9);
  return candidates.reduce((best,seat)=>{
    const along=(sector==='west'||sector==='east')?Math.abs(seat.x):Math.abs(seat.z);
    return !best||along<best.along?{seat,along}:best;
  },null)?.seat;
}
