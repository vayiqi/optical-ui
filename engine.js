// Real-time renderer for "Blame the Cat". Plain WebGL2, no libraries.
const V3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]};
const clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// quaternions [x,y,z,w]
const Q={id:()=>[0,0,0,1],axis:(a,r)=>{const s=Math.sin(r/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(r/2)]},mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],rot:(q,v)=>{const[x,y,z,w]=q,tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);return[v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx]},norm:q=>{const l=Math.hypot(...q)||1;return q.map(x=>x/l)},from:(a,b)=>{const d=V3.dot(a,b);if(d<-.9999){let u=V3.cross([1,0,0],a);if(V3.len(u)<.01)u=V3.cross([0,0,1],a);return Q.axis(V3.norm(u),Math.PI)}const c=V3.cross(a,b);return Q.norm([c[0],c[1],c[2],1+d])},slerp:(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const s=d<0?-1:1;d*=s;let u,v;if(d>.9995){u=1-t;v=t}else{const o=Math.acos(d),k=1/Math.sin(o);u=Math.sin((1-t)*o)*k;v=Math.sin(t*o)*k}v*=s;return Q.norm([a[0]*u+b[0]*v,a[1]*u+b[1]*v,a[2]*u+b[2]*v,a[3]*u+b[3]*v])},eul:(x,y,z)=>{const D=Math.PI/180;return Q.mul(Q.mul(Q.axis([0,1,0],y*D),Q.axis([1,0,0],x*D)),Q.axis([0,0,1],z*D))}};
// transforms are {p,q,s}
const TR=(p,q,s)=>({p,q:q||[0,0,0,1],s:s||1});
const tmul=(a,b)=>({p:V3.add(a.p,Q.rot(a.q,V3.mul(b.p,a.s))),q:Q.mul(a.q,b.q),s:a.s*b.s}),tpt=(a,v)=>V3.add(a.p,Q.rot(a.q,V3.mul(v,a.s)));
function m4persp(f,a,n,fr,sx,sy){const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,sx,sy,(fr+n)/(n-fr),-1,0,0,2*fr*n/(n-fr),0]}
function m4ortho(r,n,f){return[1/r,0,0,0,0,1/r,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]}
function m4look(e,t,u){const z=V3.norm(V3.sub(e,t)),x=V3.norm(V3.cross(u,z)),y=V3.cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1]}
function m4mul(a,b){const o=new Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}

// Christmas: window.XMAS=true before this file loads
const XM=!!window.XMAS,XMOB=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),SUNC=XM?'vec3(1.55,2.15,3.7)':'vec3(10.5,5.9,2.8)';
const GLSL_COMMON=`
const vec3 SUND=normalize(vec3(-.70,.47,.52));
vec3 skyc(vec3 d){float t=clamp(d.y*.5+.5,0.,1.);vec3 c=mix(vec3(.13,.16,.22),vec3(.30,.46,.80),smoothstep(.42,1.,t));
 vec3 n=normalize(vec3(.9,.55,.6)),u=normalize(vec3(0,1,0)-n*n.y),v=cross(n,u);float k=dot(d,n);if(k>0.){float a=abs(dot(d,u)/k)/.55,b=abs(dot(d,v)/k)/.2;c+=vec3(1.7,1.9,2.4)*(1.-smoothstep(.8,1.1,a))*(1.-smoothstep(.8,1.1,b));}
 n=normalize(vec3(-.3,.35,1));u=normalize(vec3(1,0,0)-n*n.x);v=cross(n,u);k=dot(d,n);if(k>0.){float a=abs(dot(d,u)/k)/.5,b=abs(dot(d,v)/k)/.16;c+=vec3(1.6,1.0,.6)*(1.-smoothstep(.8,1.1,a))*(1.-smoothstep(.8,1.1,b));}return c${XM?'*vec3(.16,.22,.40)':''};}
`;
const VS=`#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec4 aP;layout(location=1) in vec2 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aX;
#ifdef INST
layout(location=4) in vec4 iP;layout(location=5) in vec4 iQ;layout(location=6) in vec4 iT;
#endif
uniform mat4 uVP;uniform vec4 uLo;uniform vec4 uBlob[22];uniform int uNB;
#ifdef SKIN
uniform vec4 uB[45];
#endif
#ifdef STAT
uniform vec4 uRot;
#endif
#ifdef ROPE
uniform vec3 uC[34];uniform int uCN;uniform vec4 uRR;
#endif
out vec3 vW,vN,vL,vC,vI;out float vA,vM,vE; // never flat: Metal rebuilds the whole index buffer for every draw that has one

vec3 od(vec2 e){vec2 f=e*2.-1.;vec3 n=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return normalize(n);}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
#ifdef ROPE
vec3 cr(float t){float f=t*float(uCN-1);int i=int(floor(f));i=min(i,uCN-2);f-=float(i);vec3 a=uC[max(i-1,0)],b=uC[i],c=uC[i+1],d=uC[min(i+2,uCN-1)];return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
#endif
void main(){vE=0.;
#ifdef ROPE
 float t=aP.x,an=aP.y;vec3 p=cr(t),q=cr(min(t+.004,1.)),q0=cr(max(t-.004,0.));vec3 T=normalize(q-q0);vec3 U=normalize(cross(abs(T.y)<.95?vec3(0,1,0):vec3(1,0,0),T)),W=cross(T,U);vec3 d=U*cos(an)+W*sin(an);
 float L=t*uRR.y;float st=uRR.z>0.?abs(sin(an*1.5+L*26.)):1.;vW=p+d*uRR.x*(.72+.28*st);vN=normalize(d);vL=vec3(an,L,st);vC=uRR.w>0.?vec3(.01,.045,.02):uRR.z>0.?vec3(.78,.60,.36)*(.55+.45*st):vec3(1.,.60,.04);vA=.8;vI=vec3(0);vM=uRR.z>0.?19.:22.;gl_Position=uVP*vec4(vW,1);
#else
 vec3 l=uLo.xyz+aP.xyz*uLo.w;vec3 n=od(aN);vM=aP.w;vL=l;vC=aC.rgb*aC.rgb;vA=aC.a;vI=vec3(0);
#ifdef STAT
 vec2 cs=uRot.xy;vW=vec3(cs.x*l.x+cs.y*l.z,l.y,-cs.y*l.x+cs.x*l.z);vN=vec3(cs.x*n.x+cs.y*n.z,n.y,-cs.y*n.x+cs.x*n.z);vI=aX.rgb*aX.rgb*3.;vE=-1.;
 float oc=1.;if(vW.y<3.5)for(int i=0;i<uNB;i++){vec3 d=uBlob[i].xyz-vW;float r=uBlob[i].w,D=dot(d,d)+.0004;float c=max(dot(vN,d)/sqrt(D),0.);oc*=1.-.82*c*min(1.,r*r/D);}vI*=oc;vA=clamp(dot(vI,vec3(.5))*1.6,.08,1.);
#endif
#ifdef INST
 vW=iP.xyz+qr(iQ,l*iP.w);vN=qr(iQ,n);vC*=iT.rgb;vE=iT.a-1.;
#endif
#ifdef SKIN
 int a=int(aX.x+.5)*3,b=int(aX.y+.5)*3;float w=aX.z/255.;vec4 r0=mix(uB[b],uB[a],w),r1=mix(uB[b+1],uB[a+1],w),r2=mix(uB[b+2],uB[a+2],w);vec4 h=vec4(l,1);vW=vec3(dot(r0,h),dot(r1,h),dot(r2,h));vN=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
#endif
 gl_Position=uVP*vec4(vW,1);
#endif
}`;
const FS_DEPTH=`#version 300 es
precision mediump float;void main(){}`;
const FS=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler3D;
in vec3 vW,vN,vL,vC,vI;in float vA,vM,vE;out vec4 o;
uniform vec3 uEye;uniform mat4 uSM,uSD;uniform sampler2DShadow tSM,tSD;uniform samplerCube tEnv;uniform sampler3D tG;uniform vec3 uGN;uniform vec4 uJ;uniform vec3 uEm[12];uniform float uCap,uTime;uniform vec4 uHi;uniform int uTap;
${GLSL_COMMON}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 bump(vec3 N,vec3 p,float f,float a){float e=.35;float c=n3(p*f);vec3 g=vec3(n3(p*f+vec3(e,0,0))-c,n3(p*f+vec3(0,e,0))-c,n3(p*f+vec3(0,0,e))-c)/e;return normalize(N-(g-N*dot(g,N))*a);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float sh(vec3 w,vec3 n){float nl=dot(n,SUND);vec3 b=w+n*(.018+.03*(1.-nl))+SUND*.01;float a=(ign(gl_FragCoord.xy)+uJ.z)*6.2832;float s=0.;vec4 p=uSM*vec4(b,1),q=uSD*vec4(b,1);p.xyz=p.xyz*.5+.5;q.xyz=q.xyz*.5+.5;bool dq=all(greaterThan(q.xy,vec2(.005)))&&all(lessThan(q.xy,vec2(.995)));float R=uJ.w;
 for(int i=0;i<uTap;i++){float r=sqrt((float(i)+.5)/float(uTap));float t=a+float(i)*2.39996;vec2 d=vec2(cos(t),sin(t))*r;float v=texture(tSM,vec3(p.xy+d*R*uJ.x,p.z));if(dq)v=min(v,texture(tSD,vec3(q.xy+d*R*uJ.y,q.z)));s+=v;}return s/float(uTap);}
vec3 grid(vec3 w,vec3 n){vec3 g=(w-vec3(-13.,.25,-7.))/vec3(1.04,1.25,.92);g=clamp(g,vec3(0),uGN-1.);vec3 u=(g+.5)/uGN;u.y/=3.;vec3 a=texture(tG,u).rgb,b=texture(tG,u+vec3(0,1./3.,0)).rgb,c=texture(tG,u+vec3(0,2./3.,0)).rgb;a*=a*3.;b*=b*3.;c*=c*3.;float y=n.y;return y>0.?mix(b,a,y*y*sign(y)):mix(b,c,y*y);}
${XM?`const vec4 PL[9]=vec4[9](vec4(-5.8,2.3,-2.9,7.),vec4(-2.6,2.3,-3.0,6.),vec4(-.1,2.6,-3.3,5.),vec4(6.3,2.4,-2.9,7.),vec4(9.2,2.3,-3.0,5.),vec4(2.8,2.6,-3.9,6.5),vec4(-9.4,3.4,9.1,8.),vec4(-6.4,2.2,9.2,5.),vec4(2.8,5.2,-4.,6.));
const vec3 PC[9]=vec3[9](vec3(2.6,1.30,.45),vec3(2.2,1.05,.36),vec3(1.9,.62,.28),vec3(2.7,1.35,.46),vec3(1.7,.85,.30),vec3(1.7,1.15,.50),vec3(2.6,1.45,.6),vec3(1.2,.7,.3),vec3(1.0,.55,.35));`:''}
float D_(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159*d*d);}
void main(){
 int mm=int(vM+.5),cls=mm&31,em=mm>>5;vec3 V=normalize(uEye-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 al=vC;float rg=.8,mt=0.,ct=0.,sheen=0.,sss=0.;vec3 f0=vec3(.04);float fw=length(fwidth(vL));float dt=clamp(1.-fw*22.,0.,1.),df=clamp(1.-fw*90.,0.,1.);
 if(cls==0){rg=.9;N=bump(N,vL,38.,.10*dt);}
 else if(cls==1){rg=.42;N=bump(N,vL,24.,.05*dt);}
 else if(cls==2){rg=.055;}
 else if(cls==3){mt=1.;rg=.24;float k=n3(vL*vec3(7.));rg+=.16*k*k;al*=.86+.2*k;}
 else if(cls==4){rg=.42;N=bump(N,vL,46.,.12*dt);al*=.8+.4*n3(vL*9.);}
 else if(cls==5){rg=.88;sheen=.5;vec3 q=vL*230.;float wv=sin(q.x+q.z*.6)*sin(q.y+q.z*.35);N=bump(N,vL,75.,.16*dt);al*=1.+.10*wv*df;al*=.93+.14*n3(vL*13.);}
 else if(cls==6){rg=.50;sss=.55;N=bump(N,vL,150.,.07*df);}
 else if(cls==7){rg=.36;float s=n3(vec3(vL.x*70.,vL.y*16.,vL.z*70.));N=bump(N,vec3(vL.x,vL.y*.22,vL.z),90.,.42*dt);al*=.75+.5*s;f0=vec3(.055);}
 else if(cls==8){vec3 a=abs(vN);vec3 q=vL;float ax=n3(vec3(q.x*2.2,q.y*26.,q.z*26.)),r=n3(vec3(q.x*5.,q.y*90.,q.z*90.));al*=.72+.42*ax+.20*(r-.5)*dt;N=bump(N,vec3(q.x*.08,q.y,q.z),110.,.13*dt);rg=.52-.12*ax;}
 else if(cls==9){rg=.86;float k=n3(vL*5.3),m=n3(vL*21.);al*=.84+.22*k+.14*(m-.5)*dt;N=bump(N,vL,30.,.20*dt);N=bump(N,vL,120.,.13*df);}
 else if(cls==10){rg=.13;al*=.97+.05*n3(vL*20.);N=bump(N,vL,9.,.018);}
 else if(cls==11){rg=.52;sss=.9;al*=.88+.24*n3(vL*17.);}
 else if(cls==14){rg=.46;sss=.6;N=bump(N,vL,42.,.08*dt);}
 else if(cls==15){rg=.045;}
 else if(cls==16){rg=.8;sheen=.7;float s=n3(vec3(vL.xy*95.,vL.z*22.));N=bump(N,vec3(vL.xy,vL.z*.3),105.,.40*dt);al*=.80+.38*s;}
 else if(cls==17){rg=.34;sss=.25;N=bump(N,vL,110.,.26*df);al*=.95+.1*n3(vL*30.);}
 else if(cls==18){rg=.7;sss=1.;}
 else if(cls==19){rg=.6;al*=.78+.4*n3(vec3(vL.x*60.,vL.y*60.,vL.z*60.));N=bump(N,vL,60.,.15*dt);}
 else if(cls==20){rg=.03;f0=vec3(.05);}
${XM?`
 float cov=0.,dp=0.;if(vE<-.25&&cls!=2&&cls!=13&&cls!=15&&cls!=20){float gy=normalize(vN).y;cov=smoothstep(.42,.70,gy+(n3(vW*1.3)-.5)*.5+(n3(vW*8.)-.5)*.22);
  if(vE<-.75){cov*=smoothstep(.05,.22,vA)*step(-1.2,vW.y);if(vW.y<.35){float q=n3(vW*vec3(.55,1.,.55)+7.)*.62+n3(vW*vec3(2.3,1.,2.3))*.26+n3(vW*vec3(9.,1.,9.))*.12,tr=smoothstep(2.6,6.5,length((vW.xz-vec2(.3,1.9))*vec2(.72,1.)));
   float carpet=step(.16,al.r)*step(al.g,al.r*.28);dp=smoothstep(.50-.16*tr,.62-.10*tr,q)*(.55+.45*tr)*(1.-carpet);cov=max(cov*(smoothstep(.20,.60,q)*.90+.06),max(dp,.55*step(vW.y,.16)*(1.-smoothstep(.55,.85,gy))))*(1.-.93*carpet);float hang=.16*n3(vW*vec3(2.1,.5,2.1))+.05*n3(vW*7.);float below=step(vW.y,-.10-hang)*step(12.3,length(vW.xz));dp*=1.-below;cov*=mix(1.,smoothstep(.72,.93,gy)*.8,below);al*=1.+.9*below;}
  else if(vW.y>2.&&vW.y<3.75&&vW.z>-4.42&&vW.z<-2.6)cov*=smoothstep(.40,.62,n3(vW*vec3(1.5,3.,2.6)+3.)*.7+n3(vW*9.)*.3+.18*smoothstep(-3.5,-4.3,vW.z));if(vW.z<-4.6&&vW.y<3.3)cov=0.;}
  if(vE>-.7&&vE<-.55)cov*=smoothstep(.30,.62,n3(vW*3.1)*.65+n3(vW*11.)*.35)*.9;al=mix(al,vec3(.78,.85,.95),cov);rg=mix(rg,.62,cov);mt*=1.-cov;sheen*=1.-cov;vec3 sn=bump(normalize(mix(N,vec3(0,1,0),.35+.6*dp)),vW,26.,.10*dt);sn=bump(sn,vW,3.1,.10*dp);N=normalize(mix(N,sn,cov));}`:''}
 vec3 emi=em>0?uEm[em-1]${XM?'*vec3(1.9,1.7,1.4)':''}:vec3(0);${XM?'if(vE>.25){emi=vC*vE;al=vC*.3;}if(cov>.5&&vW.y<11.){vec3 gc=floor(vW*62.);float gl=h3(gc);float tw=fract(gl*57.+dot(V,vec3(41.,67.,29.))*1.7);emi+=vec3(1.5,1.7,2.1)*step(.988,gl)*smoothstep(.86,1.,tw)*dt*cov*2.2;}':''}${XM?`float rr=length(vW.xz);bool rim=vW.y<-.5&&rr>13.3;if(rim&&cls==10&&rr<16.7)emi=al*vec3(1.75,1.5,1.35);float kn=1.;if(rim&&cls==3&&rr>16.6){float th=atan(vW.x,vW.z)*85.94,fk=clamp(1.-fwidth(th)*.55,0.,1.);if(vW.y<-1.12&&vW.y>-1.92){float w=sin(th*6.2832);vec3 tg=normalize(vec3(vW.z,0.,-vW.x));N=normalize(N+tg*w*.62*fk);kn=mix(1.,.30+.70*smoothstep(-.9,.35,cos(th*6.2832)),fk);}al=vec3(.86,.58,.27);mt=1.;rg=.22;}`:''}if(cls==13){o=vec4(emi*.62,1);return;}if(cls==22){emi=vec3(2.1,.08,.035);rg=.4;}
 float nv=clamp(dot(N,V),.02,1.);vec3 L=SUND;float nl=dot(N,L);float S=1.;if(uCap<.5||true)S=nl>-.35?sh(vW,normalize(vN)*sign(dot(vN,V)+1e-5)):0.;
 vec3 Sun=${SUNC};vec3 H=normalize(L+V);float nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V,H),0.,1.);float a=max(rg*rg,.0025);float dif=max(nl,0.);
 vec3 dl=al*(1.-mt)*Sun/3.14159*dif*S;if(sss>0.){float wr=max((nl+.45)/1.45,0.);vec3 sc=al*mix(vec3(1.0,.42,.26),al/max(max(al.r,al.g),al.b),cls==6?.35:.9);dl=mix(dl,al*Sun/3.14159*wr*wr*max(S,.0)*mix(vec3(1),vec3(1.05,.92,.88),float(cls==6)),.5*sss);float back=max(-nl,0.)*float(cls==11||cls==18);dl+=al*Sun/3.14159*back*.55*S*vec3(1.,1.05,.5);dl+=sc*Sun*.018*sss*S;}
 vec3 F0=mix(f0,al,mt);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);float k=a*.5+.02;float G=.25/((nv*(1.-k)+k)*(max(nl,.0)*(1.-k)+k));vec3 sp=min(F*D_(nh,a)*G*max(nl,0.)*S,vec3(3.))*Sun;
 bool st=vI.r+vI.g+vI.b>0.;vec3 amb=st?vI:grid(vW+N*.25,N);${XM?'if(dp>.01)amb=mix(amb,grid(vW+vec3(0,.45,0),vec3(0,1,0)),dp*.85);':''}${XM?`{bool a1=vW.x>-9.4&&vW.x<1.&&vW.y<9.9,a2=vW.x>4.6&&vW.x<10.6&&vW.y<6.6;if(st&&vW.z<-4.60&&vW.z>-7.7&&(a1||a2)){amb=vW.y<3.25?amb*vec3(1.55,1.15,.72):amb*vec3(1.6,1.0,.5)+vec3(.95,.52,.17)*(.55+.45*h3(floor(vec3(vW.x*.5,vW.y*.3,1.))));}else amb*=vec3(.40,.52,.92);
  vec3 pl=vec3(0);for(int i=0;i<${XMOB?6:9};i++){vec3 d=PL[i].xyz-vW;float D=dot(d,d),q=clamp(1.-D/(PL[i].w*PL[i].w),0.,1.);pl+=PC[i]*q*q/(D*.30+.7)*max(dot(N,d)/sqrt(D+.01)*.75+.25,0.);}amb+=pl*(st?1.:.9);}`:''}float ao=st?1.:vA;if(!st){ao=mix(ao,ao*ao,.35);}
 vec3 di=al*(1.-mt)*amb*ao;if(!st)di*=mix(vec3(1),1.+al*.5,1.-vA);
 vec3 R=reflect(-V,N);vec3 Fr=F0+(max(vec3(1.-rg),F0)-F0)*pow(1.-nv,5.);vec3 ev=uCap>.5?skyc(R)*.35:textureLod(tEnv,R,rg*rg*2.2+rg*4.2).rgb;${XM?'if(rim&&cls==3){float lm=dot(ev,vec3(.3,.5,.2));vec3 rl=vec3(sin(.35),.55,cos(.35));ev=mix(ev,vec3(1.35,1.05,.72)*lm*1.9,.72)+vec3(2.6,1.55,.62)*(.10+.55*pow(max(dot(R,normalize(vec3(vW.x*.055,.62,vW.z*.055))),0.),7.)+.35*pow(max(dot(R,normalize(vec3(vW.x*.06-.45,.18,vW.z*.06))),0.),16.));ev*=kn*.72;}':''}if(cls==2)Fr=min(Fr,vec3(.42));float so=st?clamp(vA*1.25,0.,1.):clamp(pow(nv+vA,mix(1.,3.,1.-rg))-1.+vA,0.,1.);vec3 sI=ev*Fr*so;
 vec3 c=dl+sp+di+sI+emi*.8;if(sheen>0.)c+=al*sheen*pow(1.-nv,3.5)*(amb*ao*1.6+Sun*.06*S*max(nl+.3,0.));
 if(uHi.w>0.){float r=pow(1.-nv,2.);c+=uHi.rgb*uHi.w*(r*1.6+.16);}
 float al_=1.;if(cls==18){al_=.40+.35*pow(1.-nv,2.);}
 if(!(c.r+c.g+c.b<1e5))c=vec3(0);o=vec4(max(c,0.)*al_,al_);}`;
const VS_S=`#version 300 es
precision highp float;uniform mat4 uVP;uniform float uT,uH;out float a;float h(float n){return fract(sin(n)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 p=vec3(h(i*1.17+.3),h(i*2.31+.7),h(i*3.77+.1));float s=.5+1.1*pow(h(i*5.1),2.2);p.x=mix(-17.,17.,p.x)+.35*sin(uT*.9*s+i);p.z=mix(-9.,20.,p.z)+.3*cos(uT*.7*s+i*1.7);p.y=mod(p.y*18.-uT*(.75+.55*s),18.)-2.;gl_Position=uVP*vec4(p,1);float z=uH*.052*s/max(gl_Position.w,2.);a=min(1.,z/1.6)*.95;gl_PointSize=max(z,1.6);}`;
const FS_S=`#version 300 es
precision highp float;in float a;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float k=a*smoothstep(1.,.25,dot(q,q));o=vec4(vec3(.85,.95,1.15)*k,k);}`;
const VS_H=`#version 300 es
precision highp float;layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform mat4 uVP;uniform float uT,uH;out vec3 c;void main(){gl_Position=uVP*vec4(a.xyz,1);float w=max(gl_Position.w,.5);gl_Position.z-=.0035*w;c=b.rgb*(.75+.35*sin(uT*2.6+b.w*2.1));gl_PointSize=clamp(uH*a.w/w,2.,420.);}`;
const FS_H=`#version 300 es
precision highp float;in vec3 c;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float k=exp(-d*7.)*.55+exp(-d*2.6)*.16;k*=1.-d;o=vec4(c*k,0.);}`;
const VS_Q=`#version 300 es
out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,1.,1);}`;
const FS_BG=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 u;out vec4 o;uniform mat4 uIVP,uSM;uniform vec3 uEye;uniform sampler2DShadow tSM;uniform float uCap;uniform mat4 uVP;
${GLSL_COMMON}
void main(){vec4 a=uIVP*vec4(u*2.-1.,1,1);vec3 d=normalize(a.xyz/a.w-uEye);if(uCap>.5&&d.y>0.){o=vec4(skyc(d),1);gl_FragDepth=1.;return;}
 vec3 far=${XM?'vec3(.018,.036,.085)':'vec3(.030,.070,.088)'};vec3 hi=${XM?'vec3(.030,.060,.140)':'vec3(.050,.108,.128)'};o=vec4(mix(far*1.15,hi*.9,smoothstep(.0,.5,d.y)),1);gl_FragDepth=1.;if(d.y<-.001){float t=(-2.33-uEye.y)/d.y;vec3 w=uEye+d*t;float r=length(w.xz);vec4 p=uSM*vec4(w+vec3(0,.03,0),1);p.xyz=p.xyz*.5+.5;float s=0.;if(all(greaterThan(p.xy,vec2(.002)))&&all(lessThan(p.xy,vec2(.998)))){for(int i=0;i<9;i++){vec2 o2=vec2(i%3-1,i/3-1)*.0026;s+=texture(tSM,vec3(p.xy+o2,p.z));}s/=9.;}else s=1.;
  vec3 c=vec3(.045,.105,.13);float ao=1.-.86*exp(-max(r-16.7,0.)*.55);vec3 l=${SUNC}/3.14159*.4705*s+${XM?'vec3(.20,.30,.62)':'vec3(.24,.36,.60)'}*ao;vec3 g=c*l;float f=smoothstep(20.,75.,r);o=vec4(mix(g,far*1.15,f),1);vec4 q=uVP*vec4(w,1);gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);}}`;
const VS_G=`#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in vec2 aN;uniform mat4 uVP;uniform vec4 uLo;out vec3 vW,vN;vec3 od(vec2 e){vec2 f=e*2.-1.;vec3 n=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y);if(n.y<0.)n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.);return normalize(n);}void main(){vW=uLo.xyz+aP.xyz*uLo.w;vN=od(aN);gl_Position=uVP*vec4(vW,1);}`;
const FS_G=`#version 300 es
precision highp float;in vec3 vW,vN;out vec4 o;uniform vec3 uEye;uniform samplerCube tEnv;void main(){vec3 V=normalize(uEye-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;N=normalize(N+.012*vec3(sin(vW.y*3.1+vW.x*2.),sin(vW.x*4.3+vW.z),0.));float F=.045+.955*pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 r=reflect(-V,N);vec3 e=textureLod(tEnv,r,.6).rgb;o=vec4(e*F*1.5,F*.8+.03);}`;
const FS_ACC=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform float k;void main(){vec4 y=texelFetch(b,ivec2(gl_FragCoord.xy),0);if(k>.999){o=y;return;}o=mix(texelFetch(a,ivec2(gl_FragCoord.xy),0),y,k);if(!(o.r+o.g+o.b<1e6))o=vec4(0,0,0,1);}`;
const FS_DN=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=texture(a,u+px*vec2(-1,-1)).rgb+texture(a,u+px*vec2(1,-1)).rgb+texture(a,u+px*vec2(-1,1)).rgb+texture(a,u+px*vec2(1,1)).rgb;c*=.25;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-th,0.)/max(l,.001);c=min(c,vec3(6.));}o=vec4(c,1);}`;
const FS_UP=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D a;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){float w=(i==0?2.:1.)*(j==0?2.:1.);c+=texture(a,u+px*vec2(i,j)).rgb*w;}o=vec4(c/16.*k,1);}`;
const FS_OUT=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D a,b;uniform vec2 px;uniform vec4 uG;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 tm(vec3 x){x*=.70;return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(1./2.2));}
void main(){vec3 c=texture(a,u).rgb;vec3 bl=texture(b,u).rgb;vec3 e=tm(c+bl*.42);vec3 n=tm(texture(a,u+vec2(px.x,0)).rgb+bl*.42)+tm(texture(a,u-vec2(px.x,0)).rgb+bl*.42)+tm(texture(a,u+vec2(0,px.y)).rgb+bl*.42)+tm(texture(a,u-vec2(0,px.y)).rgb+bl*.42);e+=clamp((e-n*.25)*.45,-.05,.05);
 ${XM?'e=clamp(e,0.,1.);e=mix(e,e*e*(3.-2.*e),.42);e=max(e-vec3(.012,.010,.006),0.);':''}float l=dot(e,vec3(.3,.59,.11));e=mix(vec3(l),e,uG.x);e=mix(e,e*vec3(.93,1.0,1.05),(1.-l)*.35);vec2 q=u-.5;e*=1.-dot(q,q)*uG.y;e=mix(e,vec3(l)*vec3(.80,.95,1.08),uG.z);e+=uG.w;e+=(h(u*917.)-.5)*.012;o=vec4(e,1);}`;

class Engine{
 constructor(cv,low=0){this.cv=cv;this.low=low;const gl=this.gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:!!window.__keep});if(!gl)throw new Error('webgl2');this.f16=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');if(!this.f16)throw new Error('no float targets');this.parts={};this.scale=1;this.n=0;this.mob=/iPhone|iPad|Android|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&innerWidth<1100);
  const P=(v,f,d='')=>{const p=this.prog(v.replace('#version 300 es\n','#version 300 es\n'+d),f);return this.mob?this.link(p):p};
  this.p={stat:P(VS,FS,'#define STAT\n'),inst:P(VS,FS,'#define INST\n'),skin:P(VS,FS,'#define SKIN\n'),rope:P(VS,FS,'#define ROPE\n'),dstat:P(VS,FS_DEPTH,'#define STAT\n'),dinst:P(VS,FS_DEPTH,'#define INST\n'),dskin:P(VS,FS_DEPTH,'#define SKIN\n'),drope:P(VS,FS_DEPTH,'#define ROPE\n'),bg:P(VS_Q,FS_BG),glass:P(VS_G,FS_G),acc:P(VS_Q,FS_ACC),dn:P(VS_Q,FS_DN),up:P(VS_Q,FS_UP),out:P(VS_Q,FS_OUT)};if(XM){this.p.snow=P(VS_S,FS_S);this.p.halo=P(VS_H,FS_H)}
  // on a computer every program is submitted before any is checked, so they compile side by side; a phone takes them one at a time
  if(!this.mob)for(const k in this.p)this.p[k]=this.link(this.p[k]);
  this.ibuf=gl.createBuffer();this.idata=new Float32Array(12*1200);this.empty=gl.createVertexArray();
  const S=low>1?1024:this.mob||low?2048:4096;this.smS=this.shadowTex(S);this.smD=this.shadowTex(low>1?1024:2048);this.SR=27;this.DR=15.5;this.sunJit([0,0]);this.staticShadow=false;this.env=null;
  // rope tube
  {const N=150,K=9,v=[],ix=[];for(let i=0;i<=N;i++)for(let j=0;j<=K;j++)v.push(i/N,j/K*Math.PI*2,0,0);for(let i=0;i<N;i++)for(let j=0;j<K;j++){const a=i*(K+1)+j;ix.push(a,a+1,a+K+2,a,a+K+2,a+K+1)}const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);this.ropeV={vao,n:ix.length};gl.bindVertexArray(null)}}
 prog(v,f){const gl=this.gl,p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}gl.linkProgram(p);return p}
 link(p){const gl=this.gl;if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error([gl.getProgramInfoLog(p),...(gl.getAttachedShaders(p)||[]).map(h=>gl.getShaderInfoLog(h))].join('|'));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}return{p,u}}
 tex(w,h,f16=true,lin=true){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,f16?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,lin?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,fb,w,h}}
 shadowTex(s){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,s,s);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return{t,fb,s}}
 sunJit(){const S=V3.norm([-.70,.47,.52]);const mk=(r,c)=>m4mul(m4ortho(r,1,90),m4look(V3.add(c,V3.mul(S,45)),c,[0,1,0]));this.SM=mk(this.SR,[5,1,-3.5]);this.SD=mk(this.DR,[0,2,1])}
 // decode the packed model
 load(meta,raw){const gl=this.gl;const[gx,gy,gz]=meta.grid;const g=new Uint8Array(gx*gy*3*gz*4);for(let z=0;z<gz;z++)for(let y=0;y<gy;y++)for(let x=0;x<gx;x++){const i=((z*gy+y)*gx+x)*9;for(let k=0;k<3;k++){const o=((z*gy*3+(y+k*gy))*gx+x)*4;g[o]=raw[i+k*3];g[o+1]=raw[i+k*3+1];g[o+2]=raw[i+k*3+2];g[o+3]=255}}this.gt=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,this.gt);gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,gx,gy*3,gz,0,gl.RGBA,gl.UNSIGNED_BYTE,g);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE);this.grid=[gx,gy,gz];
  this.em=[];const emi={};for(const k in meta.emit){emi[k]=this.em.length+1;this.em.push(...meta.emit[k])}{const c=this.em.length/3;for(const k in emi)if(emi[k]>1)emi[k]=(emi[k]-1)/3+1;while(this.em.length<36)this.em.push(0);void c}
  const cl=meta.classes.map((c,i)=>c+32*(emi[i]||0));
  for(const P of meta.parts){const n=P.v,buf=new ArrayBuffer(n*20),u16=new Uint16Array(buf),u8=new Uint8Array(buf);let o=P.o;const d16=(of,sh)=>{const h=o,l=o+n;o+=2*n;let p=0;for(let i=0;i<n;i++){const z=raw[h+i]<<8|raw[l+i];p=(p+((z>>>1)^-(z&1)))&65535;u16[i*10+of]=sh?p*sh:p}},d8=(f)=>{let p=0;for(let i=0;i<n;i++){p=(p+raw[o+i])&255;f(i,p)}o+=n};
   d16(0);d16(1);d16(2);if(P.k!==0){d16(4,16.004);d16(5,16.004)}else{d8((i,v)=>u16[i*10+4]=v*257);d8((i,v)=>u16[i*10+5]=v*257)}d8((i,v)=>u16[i*10+3]=cl[v]);for(let a=0;a<3;a++)d8((i,v)=>u8[i*20+12+a]=v);
   if(P.k===0){for(let a=0;a<3;a++)d8((i,v)=>u8[i*20+16+a]=v)}else d8((i,v)=>u8[i*20+15]=v);if(P.k===1||P.k===2)for(let a=0;a<3;a++)d8((i,v)=>u8[i*20+16+a]=v);
   const ix=n>65535?new Uint32Array(P.i):new Uint16Array(P.i);let q=P.io,hw=0;for(let i=0;i<P.i;i++){let d=0,s=0,b;do{b=raw[q++];d|=(b&127)<<s;s+=7}while(b&128);ix[i]=hw-d;if(d===0)hw++}
   const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.UNSIGNED_SHORT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.UNSIGNED_SHORT,true,20,8);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,12);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,P.k===0,20,16);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
   if(P.k===-1||(P.k!==0&&P.k!==1&&P.k!==2)||P.n==='x'){}
   gl.bindVertexArray(null);this.parts[P.n]={vao,n:P.i,ty:n>65535?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,lo:[...P.lo,P.s],k:P.k,hi:P.r}}
  for(const n of Object.keys(this.parts)){const p=this.parts[n];if(p.k===0||p.k===3)continue;if(/^(h[ab]_|dove|wing|p|key|sheet|stool|cake|ctable|splat|cream|tray|cup|saucer|coffee|crate|orange|planter|steamer|slid|bun|bike|wheel|bouquet|camera|balloon|conf|feather|paper|veil)/.test(n)&&p.k===2-2+p.k)p.inst=true;if(/^(c_|cat$)/.test(n))p.inst=false}}
 setHalo(d){const gl=this.gl,vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);for(const i of[0,1]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)}gl.bindVertexArray(null);this.halo={vao,n:d.length/8}}
 // small generated meshes: P,N flat arrays, C linear colours per vertex, class number
 addMesh(name,P,N,C,cls,ix){const gl=this.gl,n=P.length/3,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){const k=i%3;lo[k]=Math.min(lo[k],P[i]);hi[k]=Math.max(hi[k],P[i])}const s=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/65535;const buf=new ArrayBuffer(n*20),u16=new Uint16Array(buf),u8=new Uint8Array(buf);
  for(let i=0;i<n;i++){for(let k=0;k<3;k++){u16[i*10+k]=Math.round((P[i*3+k]-lo[k])/s);u8[i*20+12+k]=Math.round(255*Math.sqrt(clamp(C[i*3+k],0,1)))}u16[i*10+3]=cls;let x=N[i*3],y=N[i*3+1],z=N[i*3+2];const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=l;y/=l;z/=l;if(y<0){const a=(1-Math.abs(z))*(x>=0?1:-1),b=(1-Math.abs(x))*(z>=0?1:-1);x=a;z=b}u16[i*10+4]=Math.round((x*.5+.5)*65535);u16[i*10+5]=Math.round((z*.5+.5)*65535);u8[i*20+15]=235}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,buf,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.UNSIGNED_SHORT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.UNSIGNED_SHORT,true,20,8);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,20,12);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,false,20,16);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);gl.bindVertexArray(null);this.parts[name]={vao,n:ix.length,ty:gl.UNSIGNED_SHORT,lo:[...lo,s],k:4,inst:true}}
 resize(w,h){w=Math.max(16,w|0);h=Math.max(16,h|0);if(this.W===w&&this.H===h)return;const gl=this.gl;this.W=w;this.H=h;this.cv.width=w;this.cv.height=h;const del=x=>{if(x){gl.deleteTexture(x.t);gl.deleteFramebuffer(x.fb)}};[this.cur,this.a0,this.a1,...(this.bl||[])].forEach(del);if(this.ms){gl.deleteFramebuffer(this.ms.fb);gl.deleteRenderbuffer(this.ms.c);gl.deleteRenderbuffer(this.ms.d)}
  const c=gl.createRenderbuffer(),d=gl.createRenderbuffer(),fb=gl.createFramebuffer(),sm=Math.min(this.low>1?0:this.mob||this.low?2:4,gl.getParameter(gl.MAX_SAMPLES));gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,window.__ms??sm,gl.RGBA16F,w,h);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,window.__ms??sm,gl.DEPTH_COMPONENT24,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);this.ms={fb,c,d};this.cur=this.tex(w,h);this.a0=this.tex(w,h);this.a1=this.tex(w,h);this.bl=[];let x=w,y=h;for(let i=0;i<6;i++){x=Math.max(2,x>>1);y=Math.max(2,y>>1);this.bl.push(this.tex(x,y))}this.n=0}
 use(p){this.gl.useProgram(p.p);return p.u}
 bindT(u,name,unit,t,ty){const gl=this.gl;if(u[name]==null)return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(ty||gl.TEXTURE_2D,t);gl.uniform1i(u[name],unit)}
 common(u,cam,cap){const gl=this.gl;gl.uniform3fv(u.uEye,cam.eye);gl.uniformMatrix4fv(u.uSM,false,this.SM);gl.uniformMatrix4fv(u.uSD,false,this.SD);this.bindT(u,'tSM',0,this.smS.t);this.bindT(u,'tSD',1,this.smD.t);if(u.tEnv!=null){this.bindT(u,'tEnv',2,cap?this.dummy():this.env,gl.TEXTURE_CUBE_MAP)}this.bindT(u,'tG',3,this.gt,gl.TEXTURE_3D);gl.uniform3fv(u.uGN,this.grid);const R=cam.soft||.05;gl.uniform4f(u.uJ,1/(2*this.SR),1/(2*this.DR),cam.seed||0,R);gl.uniform3fv(u.uEm,this.em);gl.uniform1f(u.uCap,cap?1:0);if(u.uTap)gl.uniform1i(u.uTap,this.taps||7);if(u.uHi)gl.uniform4f(u.uHi,0,0,0,0)}
 dummy(){if(this.dm)return this.dm;const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);for(let i=0;i<6;i++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGBA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([60,70,80,255]));gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return this.dm=t}
 draws(sc,vp,cam,depth,cap){const gl=this.gl;const P=depth?{s:this.p.dstat,i:this.p.dinst,k:this.p.dskin,r:this.p.drope}:{s:this.p.stat,i:this.p.inst,k:this.p.skin,r:this.p.rope};
  const pre=pp=>{const u=this.use(pp);gl.uniformMatrix4fv(u.uVP,false,vp);if(!depth)this.common(u,cam,cap);if(u.uNB!=null)gl.uniform1i(u.uNB,0);return u};
  if(depth!=='dyn'){const u=pre(P.s);if(!depth&&sc&&sc.blobs&&u.uBlob){const b=sc.blobs.slice(0,22).flat();while(b.length<88)b.push(0);gl.uniform4fv(u.uBlob,b);gl.uniform1i(u.uNB,Math.min(22,sc.blobs.length))}for(const n of['street','dial']){const m=this.parts[n];gl.uniform4fv(u.uLo,m.lo);const a=n==='dial'?(sc?.dial||0):0;gl.uniform4f(u.uRot,Math.cos(a),Math.sin(a),0,0);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,m.ty,0)}}
  if(!sc||depth==='stat')return;
  {const u=pre(P.i);let c=0;const L=[];for(const n in sc.inst){const a=sc.inst[n];if(!a.length||!this.parts[n])continue;if((n==='veil')&&!0){}L.push([n,c,a.length,a.hi]);for(const t of a){const o=c*12;if(o+12>this.idata.length){const nd=new Float32Array(this.idata.length*2);nd.set(this.idata);this.idata=nd}const d=this.idata;d[o]=t.p[0];d[o+1]=t.p[1];d[o+2]=t.p[2];d[o+3]=t.s;d[o+4]=t.q[0];d[o+5]=t.q[1];d[o+6]=t.q[2];d[o+7]=t.q[3];const k=t.c;d[o+8]=k?k[0]:1;d[o+9]=k?k[1]:1;d[o+10]=k?k[2]:1;d[o+11]=k&&k[3]||1;c++}}
   gl.bindBuffer(gl.ARRAY_BUFFER,this.ibuf);gl.bufferData(gl.ARRAY_BUFFER,this.idata.subarray(0,c*12),gl.DYNAMIC_DRAW);let last=null;const go=(n,o,k,hi)=>{const m=this.parts[n];gl.uniform4fv(u.uLo,m.lo);if(u.uHi)gl.uniform4f(u.uHi,1,.86,.55,hi||0);gl.bindVertexArray(m.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.ibuf);for(let i=0;i<3;i++){gl.enableVertexAttribArray(4+i);gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,48,o*48+i*16);gl.vertexAttribDivisor(4+i,1)}gl.drawElementsInstanced(gl.TRIANGLES,m.n,m.ty,0,k)};for(const[n,o,k,hi]of L){if(n==='veil'){if(!depth)last=[n,o,k];continue}go(n,o,k,hi)}this.late=last?()=>{gl.useProgram(P.i.p);go(...last)}:null}
  {const u=pre(P.k);for(const s of sc.skin){const m=this.parts[s.n];if(!m)continue;gl.uniform4fv(u.uLo,m.lo);gl.uniform4fv(u.uB,s.b);if(u.uHi)gl.uniform4f(u.uHi,1,.86,.55,s.hi||0);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,m.ty,0)}}
  if(sc.ropes.length){const u=pre(P.r);gl.bindVertexArray(this.ropeV.vao);for(const r of sc.ropes){if(r.thread){if(depth)continue;gl.disable(gl.DEPTH_TEST)}const f=new Float32Array(102);const n=Math.min(34,r.c.length);let L=0;for(let i=0;i<n;i++){f.set(r.c[i],i*3);if(i)L+=V3.len(V3.sub(r.c[i],r.c[i-1]))}gl.uniform3fv(u.uC,f);gl.uniform1i(u.uCN,n);gl.uniform4f(u.uRR,r.r,L,r.thread?0:1,r.wire?1:0);gl.drawElements(gl.TRIANGLES,this.ropeV.n,gl.UNSIGNED_SHORT,0);if(r.thread)gl.enable(gl.DEPTH_TEST)}}}
 shadows(sc){const gl=this.gl;gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);if(!this.staticShadow){gl.bindFramebuffer(gl.FRAMEBUFFER,this.smS.fb);gl.viewport(0,0,this.smS.s,this.smS.s);gl.clear(gl.DEPTH_BUFFER_BIT);this.draws(null,this.SM,null,'stat');this.staticShadow=true}gl.bindFramebuffer(gl.FRAMEBUFFER,this.smD.fb);gl.viewport(0,0,this.smD.s,this.smD.s);gl.clear(gl.DEPTH_BUFFER_BIT);if(sc)this.draws(sc,this.SD,null,'dyn');gl.disable(gl.POLYGON_OFFSET_FILL)}
 bg(ivp,vp,eye,cap){const gl=this.gl,u=this.use(this.p.bg);gl.uniformMatrix4fv(u.uIVP,false,ivp);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uSM,false,this.SM);gl.uniform3fv(u.uEye,eye);gl.uniform1f(u.uCap,cap?1:0);if(u.uTap)gl.uniform1i(u.uTap,this.taps||7);this.bindT(u,'tSM',0,this.smS.t);gl.bindVertexArray(this.empty);gl.depthFunc(gl.LEQUAL);gl.drawArrays(gl.TRIANGLES,0,3)}
 async capture(){const gl=this.gl,rest=()=>new Promise(r=>{gl.flush();setTimeout(r,20)});this.shadows(null);await rest();const S=this.mob?128:256,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);const F=gl.TEXTURE_CUBE_MAP_POSITIVE_X;for(let i=0;i<6;i++)gl.texImage2D(F+i,0,gl.RGBA16F,S,S,0,gl.RGBA,gl.HALF_FLOAT,null);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MAG_FILTER,gl.LINEAR);const fb=gl.createFramebuffer(),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,S,S);const D=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],U=[[0,-1,0],[0,-1,0],[0,0,1],[0,0,-1],[0,-1,0],[0,-1,0]],eye=[.4,3.4,3.0];for(let i=0;i<6;i++){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,F+i,t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);const vp=m4mul(m4persp(Math.PI/2,1,.3,200,0,0),m4look(eye,V3.add(eye,D[i]),U[i]));this.draws(null,vp,{eye,soft:.08},false,true);this.bg(inv4(vp),vp,eye,true);await rest()}gl.bindTexture(gl.TEXTURE_CUBE_MAP,t);gl.generateMipmap(gl.TEXTURE_CUBE_MAP);this.env=t;gl.deleteFramebuffer(fb);gl.deleteRenderbuffer(d)}
 quad(p,dst,set){const gl=this.gl,u=this.use(p);gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.fb:null);gl.viewport(0,0,dst?dst.w:this.W,dst?dst.h:this.H);set(u);gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3)}
 // sc: scene, cam:{eye,at,fov,sx,sy,ap,focus}, moved: scene changed since last frame
 frame(sc,cam,moved,post){const gl=this.gl,W=this.W,H=this.H;if(moved)this.n=0;const N=this.maxN||(this.mob?48:72);if(this.n>=N&&!post.force)return false;const i=this.n;
  if(i===0)this.shadows(sc);const asp=W/H;let e=cam.eye,at=cam.at;const f=V3.norm(V3.sub(at,e)),r=V3.norm(V3.cross(f,[0,1,0])),up=V3.cross(r,f);let sx=cam.sx||0,sy=cam.sy||0;const hal=(k,b)=>{let f=1,x=0;while(k>0){f/=b;x+=f*(k%b);k=Math.floor(k/b)}return x};let jx=0,jy=0;
  if(i>0){jx=(hal(i,2)-.5)*2/W;jy=(hal(i,3)-.5)*2/H;const R=(cam.ap||0)*Math.sqrt(i/N),a=i*2.39996;const o=V3.add(V3.mul(r,Math.cos(a)*R),V3.mul(up,Math.sin(a)*R));const F=cam.focus;const t=Math.tan(cam.fov/2);sx-=Math.cos(a)*R/F/t/asp;sy-=Math.sin(a)*R/F/t;e=V3.add(e,o);at=V3.add(at,o)}
  const vp=m4mul(m4persp(cam.fov,asp,.8,260,sx+jx,sy+jy),m4look(e,at,[0,1,0]));const c2={eye:e,soft:i>0?.075:.05,seed:i>0?hal(i,5):0};
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms.fb);gl.viewport(0,0,W,H);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.clearColor(0,0,0,1);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  this.draws(sc,vp,c2,false);this.bg(inv4(vp),vp,e,false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);{const u=this.use(this.p.glass),m=this.parts.glass;gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform4fv(u.uLo,m.lo);gl.uniform3fv(u.uEye,e);this.bindT(u,'tEnv',2,this.env,gl.TEXTURE_CUBE_MAP);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,m.ty,0)}if(this.late)this.late();if(XM&&this.halo){const u=this.use(this.p.halo);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform1f(u.uT,sc.t||0);gl.uniform1f(u.uH,H*(cam.k||1));gl.bindVertexArray(this.halo.vao);gl.drawArrays(gl.POINTS,0,this.halo.n)}if(XM){const u=this.use(this.p.snow);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform1f(u.uT,sc.t||0);gl.uniform1f(u.uH,H*(cam.k||1));gl.bindVertexArray(this.empty);gl.drawArrays(gl.POINTS,0,this.mob?1800:4200)}gl.depthMask(true);gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.ms.fb);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.cur.fb);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.disable(gl.DEPTH_TEST);
  this.quad(this.p.acc,this.a1,u=>{this.bindT(u,'a',0,this.a0.t);this.bindT(u,'b',1,this.cur.t);gl.uniform1f(u.k,1/(i+1))});[this.a0,this.a1]=[this.a1,this.a0];this.n++;this.present(post);return true}
 present(post){const gl=this.gl;gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);let s=this.a0;this.bl.forEach((b,k)=>{const q=s;this.quad(this.p.dn,b,u=>{this.bindT(u,'a',0,q.t);gl.uniform2f(u.px,.5/q.w,.5/q.h);gl.uniform1f(u.th,k?0:1.15)});s=b});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let k=this.bl.length-1;k>0;k--){const a=this.bl[k],b=this.bl[k-1];this.quad(this.p.up,b,u=>{this.bindT(u,'a',0,a.t);gl.uniform2f(u.px,1/a.w,1/a.h);gl.uniform1f(u.k,.62)})}gl.disable(gl.BLEND);
  this.quad(this.p.out,null,u=>{this.bindT(u,'a',0,this.a0.t);this.bindT(u,'b',1,this.bl[0].t);gl.uniform2f(u.px,1/this.W,1/this.H);gl.uniform4f(u.uG,post.sat??1.02,post.vig??.55,post.cold??0,post.flash??0)})}}
function inv4(m){const[a,b,c,d,e,f,g,h,i,j,k,l,n,o,p,q]=m,A=a*f-b*e,B=a*g-c*e,C=a*h-d*e,D=b*g-c*f,E=b*h-d*f,F=c*h-d*g,G=i*o-j*n,H=i*p-k*n,I=i*q-l*n,J=j*p-k*o,K=j*q-l*o,L=k*q-l*p,t=1/(A*L-B*K+C*J+D*I-E*H+F*G);return[(f*L-g*K+h*J)*t,(c*K-b*L-d*J)*t,(o*F-p*E+q*D)*t,(k*E-j*F-l*D)*t,(g*I-e*L-h*H)*t,(a*L-c*I+d*H)*t,(p*C-n*F-q*B)*t,(i*F-k*C+l*B)*t,(e*K-f*I+h*G)*t,(b*I-a*K-d*G)*t,(n*E-o*C+q*A)*t,(j*C-i*E-l*A)*t,(f*H-e*J-g*G)*t,(a*J-b*H+c*G)*t,(o*B-n*D-p*A)*t,(i*D-j*B+k*A)*t]}
