import {recognizeLocally} from './ine-ocr.js';

// Recognize a single plate-shaped line. Do not combine unrelated lines or guess
// ambiguous characters (e.g. O/0), and leave unusual formats to manual review.
function candidate(line) {
  const value = line.trim().toUpperCase()
    .replace(/[‐‑–—]/g, '-').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ');
  if (!/^[A-Z0-9]+(?:[ -][A-Z0-9]+){0,3}$/.test(value)) return '';
  const compact = value.replace(/[ -]/g,'');
  if (compact.length < 5 || compact.length > 8 || !/[A-Z]/.test(compact) ||
      (compact.match(/\d/g) || []).length < 2) return '';
  if (/[A-Z]{4,}/.test(compact) && !/^DEMO-?\d{2,4}$/.test(value)) return '';
  return value.replace(/ /g,'-');
}

export function plateFromOcr({blocks, text, confidence}) {
  const choices = new Map();
  function consider(line, score) {
    if (score < 65) return;
    const value = candidate(line);
    if (value) choices.set(value.replace(/-/g,''),value);
  }
  if (blocks?.length) {
    for (const block of blocks) for (const paragraph of block.paragraphs)
      for (const line of paragraph.lines) consider(line.text,line.confidence);
  } else {
    for (const line of text.split(/[\r\n]+/)) consider(line,confidence);
  }
  return choices.size === 1 ? choices.values().next().value : '';
}

// Find light, horizontal panels containing dark strokes. A downscaled copy
// keeps the search small. OCR reads each selected crop at its original scale.
function plateRegions(source) {
  const thumb=document.createElement('canvas');
  const scale=Math.min(1,480/Math.max(source.width,source.height));
  const w=thumb.width=Math.max(1,Math.round(source.width*scale));
  const h=thumb.height=Math.max(1,Math.round(source.height*scale));
  const ctx=thumb.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h).data;
  const light=new Uint8Array(w*h);
  for(let i=0;i<light.length;i++)light[i]=(pixels[4*i]*.299+pixels[4*i+1]*.587+pixels[4*i+2]*.114);
  const boxes=[];
  const queue=new Int32Array(w*h);
  for(const threshold of [205,160]){
    const seen=new Uint8Array(w*h);
    for(let seed=0;seed<light.length;seed++){
      if(seen[seed] || light[seed]<threshold)continue;
      seen[seed]=1;queue[0]=seed;
      let left=w,right=0,top=h,bottom=0,count=1;
      for(let tail=0;tail<count;tail++){
        const at=queue[tail],x=at%w,y=(at-x)/w;
        left=Math.min(left,x);right=Math.max(right,x);
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        if(x>0)add(at-1);if(x+1<w)add(at+1);if(y>0)add(at-w);if(y+1<h)add(at+w);
      }
      function add(index){
        if(!seen[index] && light[index]>=threshold){seen[index]=1;queue[count++]=index;}
      }
      const width=right-left+1,height=bottom-top+1,ratio=width/height;
      if(width<22 || height<6 || ratio<1.4 || ratio>6.5 || count<width*height*.48)continue;
      let dark=0;
      for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)if(light[y*w+x]<threshold-60)dark++;
      const ink=dark/(width*height);
      if(ink<.035 || ink>.48)continue;
      const score=Math.min(1,width/65)+Math.min(1,ink/.15)-Math.abs(Math.log(ratio/3))*.5;
      boxes.push({left,top,width,height,score});
    }
  }
  const selected=[];
  for(const box of boxes.sort((a,b)=>b.score-a.score)){
    const overlap=selected.some(b=>Math.abs((b.left+b.width/2)-(box.left+box.width/2))<box.width*.35 &&
      Math.abs((b.top+b.height/2)-(box.top+box.height/2))<box.height*.35);
    if(!overlap)selected.push(box);
    if(selected.length===4)break;
  }
  return selected.map(({left,top,width,height})=>({left:left/scale,top:top/scale,width:width/scale,height:height/scale}));
}

export function readPlate(blob, options={}) {
  return recognizeLocally(blob, {...options,label:'las placas',regions:plateRegions,extract:plateFromOcr});
}
