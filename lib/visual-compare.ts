export const maxPixels=4_000_000;
export function comparePixels(before:Uint8ClampedArray, after:Uint8ClampedArray, width:number, height:number, threshold:number) {
  const pixels=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||pixels>maxPixels||
    before.length!==pixels*4||after.length!==pixels*4||!Number.isInteger(threshold)||threshold<0||threshold>255) throw new Error("Invalid or oversized pixel data.");
  const diff=new Uint8ClampedArray(before.length);
  let changed=0,left=width,right=-1,top=height,bottom=-1;
  for(let i=0;i<before.length;i+=4){
    // Transparent pixels are composited on the same white background.
    const a=before[i+3]/255,b=after[i+3]/255;
    let difference=0;
    for(let c=0;c<3;c++)difference=Math.max(difference,Math.abs(Math.round(a*before[i+c]+255*(1-a))-Math.round(b*after[i+c]+255*(1-b))));
    const flagged=difference>threshold;
    if(flagged){
      changed++;
      const y=Math.floor(i/4/width),x=(i/4)%width;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    // Faint context makes highlighted changes locatable without transmitting image contents.
    const level=Math.round(230+0.09*((after[i]+after[i+1]+after[i+2])/3));
    diff[i]=flagged?201:level;diff[i+1]=flagged?45:level;diff[i+2]=flagged?78:level;diff[i+3]=255;
  }
  return {diff,changed,total:pixels,bounds:changed?{left,top,right,bottom}:null};
}
