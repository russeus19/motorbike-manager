const white="#f7faf8";
export function text(c,s,x,y,size,weight,color,w,font="Arial"){
  c.fillStyle=color;c.textAlign="center";c.textBaseline="middle";
  c.font=weight+" "+size+"px "+font;
  c.fillText(s,x,y,w);
}
export function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
export function boardCopy(bg,fg,title,style="900",sub="",font="Arial"){
  return (c,w,h)=>{
    rect(c,0,0,w,h,bg);
    text(c,title,w/2,h*(sub?.39:.54),h*(sub?.62:.83),style,fg,w*.93,font);
    if(sub)text(c,sub,w/2,h*.82,h*.213,"700",fg,w*.95);
  };
}

export function repeated(draw,n){
  return (c,w,h)=>{
    for(let i=0;i<n;i++){
      c.save();c.translate(w*i/n,0);draw(c,w/n,h);c.restore();
    }
  };
}

export function distanceCopy(d){
  return (c,w,h)=>{
    rect(c,0,0,w,h,white);
    text(c,String(d),w/2,h*.536,h*.78,900,"#101724",w*.9);
  };
}
