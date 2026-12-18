import * as T from 'three';

// Analytic, instanced particles. Only time and wind change after construction.
// All trajectories depend on absolute time, so seeking and offline renders agree.
export function particles(group, recipe) {
  const {kind, id=1, seed=1, colors, style='stylized', density=1, turbulence=1, mod=false} = recipe;
  const film=style==='cinematic'
  const coarse=recipe.quality==='eco'||recipe.lod>=2
  const smoothness=[1,.84,.62,.44][recipe.lod]??1
  const u = {
    time:{value:0}, wind:{value:new T.Vector2()}, code:{value:id}, turb:{value:turbulence},
    mode:{value:film||style==='natural'?0:style==='toon'?2:1}, extra:{value:mod?1:0},
    base:{value:new T.Color(colors[0])}, mid:{value:new T.Color(colors[1])}, tip:{value:new T.Color(colors[2])},
    grain:{value:null}
  };
  let s = ((seed|0) ^ Math.imul(id,456791)) >>> 0;
  const random = () => (s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
  function noise() {
    // Smooth periodic noise, packed once for repeated samples on billboards.
    const bytes = new Uint8Array(128*128);
    for(let i=0;i<bytes.length;i++) bytes[i]=random()*256;
    const texture = new T.DataTexture(bytes,128,128,T.RedFormat);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.magFilter=texture.minFilter=T.LinearFilter;
    texture.needsUpdate=true;
    return texture;
  }
  const header = `
    uniform float time,code,turb,mode,extra;
    uniform vec2 wind;
    uniform vec3 base,mid,tip;
    varying vec4 info;
    varying vec2 coord;
    const float tau=6.28318530718;
    float sat(float a){return clamp(a,0.,1.);}
    float bell(float a){return max(0.,4.*a*(1.-a));}
    float fade(float a){return smoothstep(0.,.09,a)*(1.-smoothstep(.68,1.,a));}
    vec2 polar(float a){return vec2(cos(a),sin(a));}
    mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    vec3 palette(float h){return mix(mix(base,mid,sat(2.*h)),tip,sat(2.*h-1.));}
  `;
  let texRefs=0;
  function emit(count,move,shade,order=6,segments=1,fixed=false) {
    const extraCount=film&&['wind','motes','fireflies','stars','shards','leaves'].includes(kind)?(recipe.quality==='eco'?1.3:kind==='leaves'?1.65:2.55):1
    const n = fixed ? count : Math.max(1,Math.round(count*extraCount*density*(mod?.44:1)));
    if(segments>12)segments=Math.max(9,Math.ceil(segments*smoothness))
    const geometry = new T.InstancedBufferGeometry();
    const pos=[], index=[];
    for (let j=0;j<=segments;j++) {
      const i=j*2,x=2*j/segments-1;
      pos.push(x,-1,0,x,1,0);
      if(j<segments) index.push(i,i+2,i+1,i+1,i+2,i+3);
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setIndex(index);
    const rand = new Float32Array(n*4), rand2 = new Float32Array(n*4);
    for(let j=0;j<n;j++){
      rand.set([random(),random(),random(),random()],j*4);
      rand2.set([random(),random(),(j+.5)/n,j],j*4);
    }
    geometry.setAttribute('randoms',new T.InstancedBufferAttribute(rand,4));
    geometry.setAttribute('offsets',new T.InstancedBufferAttribute(rand2,4));
    geometry.instanceCount=n;
    const textured=shade.includes('n2(');
    if(textured && !u.grain.value)u.grain.value=noise();
    const material = new T.ShaderMaterial({
      uniforms:u, side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:header+`
        attribute vec4 randoms,offsets;
        void main(){
          float t=time, a=randoms.x,b=randoms.y,c=randoms.z,d=randoms.w;
          float e=offsets.x,f=offsets.y,i=offsets.z,j=offsets.w;
          float r=fract(a+t*.5), h=c, alpha=1., angle=0.;
          float v=(position.x+1.)*.5, w=position.y;
          vec3 p=vec3(0.);
          vec2 sz=vec2(.1);
          coord=position.xy;
          bool flatOnGround=false;
          ${move}
          info=vec4(r,h,alpha,e);
          vec2 q=spin(angle)*(position.xy*sz);
          if(flatOnGround) p.xz+=q;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          if(!flatOnGround) mv.xy+=q*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:header+(textured?`
        uniform sampler2D grain;
        float n2(vec2 xy){
          vec2 u=fract(xy);
          return texture2D(grain,(floor(xy)+.5+u*u*(3.-2.*u))/128.).r;
        }`:'')+`
        float edge(float x,float dist){
          float aa=max(.008,.66*fwidth(dist));
          return 1.-smoothstep(x-aa,x+aa,dist);
        }
        void main(){
          vec2 q=coord;
          float r=info.x,h=info.y,k=info.w,alpha=info.z,l=length(q);
          vec3 col=palette(h);
          ${shade}
          if(alpha<.003)discard;
          gl_FragColor=vec4(col,sat(alpha));
          #include <colorspace_fragment>
        }`
    });
    material.forceSinglePass=true;
    if(textured) {
      texRefs++;
      material.addEventListener('dispose',()=>{if(--texRefs===0)u.grain.value.dispose();});
    }
    const mesh=new T.Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=order;
    mesh.name='VFX · '+kind;
    group.add(mesh);
  }
  const glow=`
    float g=max(0.,1.-l);
    col=mix(col,tip,smoothstep(.35,.91,g));
    alpha*=g*g;
  `;
  const star=`
    float glint=abs(q.x*q.y)*46.+l;
    float core=edge(.94,glint);
    float glow=max(0.,1.-l);
    col=mix(col,tip,core);
    alpha*=core+glow*glow*(mode==2.?.15:.85);
  `;
  // The head is a sphere and the wake a tapered capsule. The apparent normal
  // gives a separate sky reflection, transmitted light and caustic at the rim.
  const drop=`
    float stretch=sat(.21+.74*k+.28*abs(2.*r-1.));
    vec2 p=q*vec2(1.,.94);
    float head=length(p-vec2(0.,.19))-.65;
    float tail=length(p-vec2(0.,clamp(p.y,-.79*stretch,.17)))-(.43+.4*p.y)*stretch;
    float d=min(head,tail)-.16*pow(sat(1.-abs(head-tail)/.64),2.);
    float f=sat(1.+d*1.63);
    float caustic=edge(.123,abs(d+.14))*(.36+.6*sat(.28-p.y));
    float spec=edge(.13,length((p-vec2(-.28,.45))*vec2(1.13,.77)));
    float rim=edge(.052,abs(d+.038));
    if(mode==2.){
      col=mix(base,mid,step(.03,p.y-f*.18));
      col=mix(col,tip,sat(caustic*.8+spec+rim*.58));
      alpha*=.96;
    }else{
      col=mix(base,mid,.39+.47*sat(.46+p.y-.58*f));
      col=mix(col,palette(h),.29)+tip*(.4*f*f+caustic*.75+1.57*spec+.32*rim);
      alpha*=.58+.39*f+spec;
    }
    alpha*=edge(0.,d);
  `;
  const ember=`
    float g=max(0.,1.-l);
    float d=length(vec2(q.x,q.y-clamp(q.y,-.45,.42)))-(.17+.088*q.y);
    float core=edge(.01,d);
    col=mix(mid,palette(.65+.4*h),core)*(.84+.76*edge(-.07,d));
    alpha*=.72*g*g+core;
  `;
  // Foam islands with little concave gaps. The same field is used at the
  // waterline, along the splash membrane and at the breaking lip of a wave.
  const bubbles=`
    vec2 z=vec2(q.x*1.64,q.y*1.47);
    float a=length(z-vec2(.33,.22))-.74;
    float b=length(z-vec2(-.51,.06))-.61;
    float c=length(z-vec2(.07,-.39))-.65;
    float field=min(a,min(b,c));
    float rims=min(abs(a+.08),min(abs(b+.08),abs(c+.08)));
    float glint=edge(.085,rims);
    col=mix(mid,tip,sat(.34+.6*q.y+glint*.71));
    alpha*=edge(.0,field)*(.36+.51*glint+.14*sat(q.y+.5));
  `;
  const foamBand=`
    float across=abs(q.y);
    float ripple=.11*sin(14.*q.x-7.*time+k*19.)+.043*sin(35.*q.x+k*13.);
    float distanceToLip=across-.78-ripple;
    float reflected=edge(.08,abs(distanceToLip+.13));
    float fillet=edge(.07,abs(q.y-.31-ripple));
    col=mix(palette(h*.68),tip,sat(reflected+fillet*.49+across*.23));
    alpha*=edge(0.,distanceToLip);
  `;
  const cloud=`
    vec2 u=q*2.7+vec2(k*77.,-time*.43);
    float n=n2(u)*.53+n2(u*2.3+time*.36)*.3+n2(u*4.9)*.17;
    float dist=l-(n-.5)*.49;
    float z=sat(1.-dist+.16*q.y);
    col=mix(palette(h*.68),tip,(.1+.52*n)*z);
    if(mode==2.){
      alpha*=edge(.77,dist)*.89;
      col=palette(h*.44+step(.52,z)*.28+step(.69,z)*.17);
    }else{
      alpha*=mode==1.?smoothstep(.02,.49,1.-dist)*(.42+.66*n):sat((1.-l)*1.6*n+.48*n-.29)*edge(1.,l);
    }
  `;
  const ring=`
    float a=atan(q.y,q.x);
    float wave=sin(a*5.+time*2.7+k*17.)+.43*sin(a*13.-time*2.);
    float d=l-.84-(.011+.009*turb)*wave;
    float mainRing=edge(.024,abs(d));
    float broken=edge(.009,abs(d+.109+.021*wave))*smoothstep(-.64,.18,wave);
    float wake=edge(.007,abs(d-.058))*(.48+.38*sin(17.*a+time*3.));
    float bead=length(vec2(fract(a*7.63944)-.5,d*9.+.39));
    float foam=edge(.21,bead)*smoothstep(-.38,.73,wave);
    col=mix(mid,tip,sat(.27+.26*cos(a*3.+r*tau)+foam+.43*mainRing));
    alpha*=mainRing+.83*broken+wake+foam+.21*max(0.,1.-l);
  `;
  const ripples = (count=5) => emit(count,`
    r=fract(t*.61+i);
    flatOnGround=true;
    float rad=.1+2.35*pow(r,.74);
    sz=vec2(rad);
    p.y=.047+.01*e;
    p.xz+=wind*r*.038;
    alpha=fade(r)*(.95-.32*extra);
    if(code==42.)p.y=1.6;
    if(code==966.)p.y+=1.8*r;
  `,ring,3);
  const surface=()=>emit(1,`
    flatOnGround=true;p.y=.028;sz=vec2(2.42);
  `,`
    vec2 uv=q*3.1+wind*.07*time;
    float n=n2(uv+time*.34)+.5*n2(uv*2.1-time*.51);
    float rad=l+.12*n;
    float wave=.5+.5*sin(n*14.+rad*19.-time*2.);
    float foam=smoothstep(.90,.99,wave);
    col=palette(.14+.24*wave+.34*foam+.16*n);
    alpha*=edge(.98,rad)*(.74+.22*foam);
  `,1,1,true);
  const droplets=(count=130)=>emit(count,`
    r=fract(t*(.8+.51*b)+a);
    p.xz=polar(tau*c)*(.21+r*(.7+1.6*d))+wind*r*r*.12;
    p.y=.06+bell(r)*(.13+.8*e);
    sz=vec2(.022+.044*f,.039+.055*f);
    vec2 outflow=polar(tau*c)*(.7+1.6*d)+wind*.24*r;
    vec3 velocity=mat3(modelViewMatrix)*vec3(outflow.x,(4.-8.*r)*(.13+.8*e),outflow.y);
    angle=-atan(velocity.x,velocity.y+.00001);
    alpha=fade(r);h=.52+.47*b;
  `,drop,8);
  const embers=(count=136)=>emit(count,`
    r=fract(a+t*(.4+.42*b));
    float high=r*(2.5+2.1*e);
    float turn=tau*(c+r*(.29+e*.24));
    float rad=(.2+1.2*f)*(.48+r);
    if(code==412.){
      turn=tau*(a+c+r*1.14);
      rad=(.44+d*.68)*(1.+r*1.63);
      high=r*5.25;
    }
    p.xz=polar(turn)*rad+(wind*.24*r*r)+polar(t*2.+b*tau)*.09*turb;
    p.y=.04+high;
    angle=atan((.72*sin(turn)-wind.x*.16),1.);
    sz=vec2(.027+.057*d,.046+.1*d)*(1.-r*.58);
    h=.5+.5*f;alpha=fade(r)*(.83+.17*cos(t*13.+c*17.));
  `,ember,10);

  if (kind==='steps') {
    // Six alternating heel/toe stamps and corresponding wind-blown puffs.
    emit(6,`
      r=fract(t*.36-j/6.);
      float foot=mod(j,2.)-.5;
      flatOnGround=true;sz=vec2(.25,.42);angle=-1.05+foot*.25;
      p=vec3((j-2.5)*.61+foot*.22,.05,(2.5-j)*.37+foot*.5);
      alpha=fade(r)*.95;
    `,`
      float toe=length((q-vec2(0.,-.36))*vec2(1.17,1.8));
      float heel=length((q-vec2(0.,.57))*vec2(1.45,2.7));
      float sole=min(toe,heel);
      ${film?`
      float grit=n2(q*73.+k*8.)*.55+.45*n2(q*12.);
      float lugs=step(.54,fract((q.y-.32*abs(q.x)) *8.));
      float shape=edge(.79+grit*.19,sole);
      float rim=edge(.96+grit*.16,sole)-shape;
      float pressure=shape*(.55+.45*grit)*(1.-.56*lugs);
      col=palette(.17+grit*.23)*(.09+rim*.98+grit*.23)+tip*rim*.22;
      alpha*=min(1.,pressure+rim*.61);
      `:`
      float groove=step(.49,fract((q.y+abs(q.x)*.18)*3.));
      col=palette(.09+.4*groove+.34*smoothstep(.77,1.,sole)+.2*(1.-r));
      alpha*=edge(.94,sole);
      `}
    `,3,1,true);
    emit(42,`
      float boot=mod(j,6.);
      r=fract(t*.36-boot/6.-a*.033);
      float foot=mod(boot,2.)-.5;
      p=vec3((boot-2.5)*.61+foot*.22,.05+.85*r,(2.5-boot)*.37+foot*.5);
      p.xz+=polar(c*tau)*(.15+.45*r)+wind*.21*r;
      sz=vec2(.12+.18*r);angle=t*.68+b*tau;
      alpha=fade(r)*max(0.,.62-1.1*r);
    `,cloud);
  } else if (kind==='dust'||kind==='smoke'||kind==='mist') {
    const dusty=kind==='dust', fog=kind==='mist';
    const motion=dusty?`
      float walk=code<27.?1.:0.;
      float phase=floor(c*4.);
      r=fract(t*(walk==1.?.59:.75)-phase*.25*walk-a*.18);
      p.xz=polar(tau*b)*(.13+(1.-pow(1.-r,3.))*(.36+1.76*d)*(1.-.52*walk));
      p.xz+=vec2(.77,-.44)*(phase-1.5)*walk;
      p.xz+=wind*.14*r*r;
      p.y=.08+r*(.4+.87*f)+.17*bell(r);
      sz=vec2(.19+.71*r)*(.65+.64*e);
      alpha=fade(r)*(1.-.52*r)*.73;
    `:fog?`
      r=fract(a+t*(.096+.072*e));
      vec2 dir=normalize(wind+vec2(.0001));
      p.xz=polar(c*tau)*sqrt(f)*(3.+e*2.)+(r-.5)*wind*.64;
      p.xz+=polar(b*tau+t*.55)*.34*turb;
      p.y=.18+b*.84+.16*sin(c*8.+t);
      if(code==91.||code==92.){p.y+=3.8;if(code==92.)p.x+=sign(p.x)*2.5*(1.+sin(t));}
      sz=vec2(1.6+1.3*d,.63+.64*d);
      alpha=fade(r)*(.28+.26*e);
    `:`
      r=fract(a+t*(.18+.18*e));
      p.xz=polar(b*tau+t*.25)*(.08+.39*f+r*.59);
      p.xz+=wind*.47*r*r+polar(d*tau+r*8.-time*.72)*(.32*r+.08)*turb;
      p.y=.14+r*(3.46+1.24*c);
      if(code==125.||code==126.||code==232.||code==460.){
        p.y=1.3+r*.78+.23*sin(t+c*tau);
        p.x+=3.86*r-1.74;
        if(code==126.)p.z+=sign(f-.5)*.38;
      }
      sz=vec2(.21+r*(.68+1.08*b))*(1.-.32*extra);
      angle=t*(d-.5)+c*tau;
      alpha=fade(r)*(.86-.46*r);
    `;
    emit(dusty?66:fog?38:46,motion,cloud,4);
    if(dusty)emit(115,motion+`
      sz=vec2(.01+.036*f,.018+.058*d);
      p.y*=bell(r)*(1.+f);angle=d*tau+9.*r;alpha=fade(r);
    `,`alpha*=edge(.94,abs(q.x)+abs(q.y));`,7);
  } else if (kind==='ripple') {
    if(!mod && [5,35,54,174,180,181,188,193,465,618,627].includes(id))surface();
    if(id===54)emit(96,`
      r=fract(a+t*(1.+f));flatOnGround=true;p.xz=polar(c*tau)*sqrt(b)*2.;
      p.y=.06;sz=vec2(.08+r*.45);alpha=fade(r);
    `,ring,3);
    else ripples();
  } else if (kind==='splash') {
    ripples(3);
    const bubble=[20,43,180,182,184,398,611,633].includes(id);
    if(bubble){
      emit(92,`
        r=fract(a+t*(.19+.23*d));
        p.xz=polar(b*tau)*(.26+f*1.36)+wind*r*r*.22+polar(r*11.+c*tau)*.18*turb;
        p.y=r*(2.8+1.9*e);sz=vec2(.035+b*b*.25)*(.49+r);
        alpha=fade(r);
      `,`
        float rim=smoothstep(.65,.94,l);
        float light=edge(.113,length(q-vec2(-.26,.59)));
        col=mix(palette(h*.49+.2),tip,rim*.9+light);
        alpha*=edge(.98,l)*(.26+.69*rim+light);
      `);
    }else{
      // Each angular sample shares an impact time. Both ends of the membrane
      // meet at the seam, and the rim sheds small ballistic beads.
      if(!mod)emit(1,`
        r=fract(t*.79);
        float theta=tau*v, top=.5+.5*w;
        float petal=.5+.5*cos(11.*theta+.88*sin(5.*theta)+.94*r);
        float teeth=petal*petal*(.61+.39*sin(7.*theta+1.7*r));
        float crown=bell(sat(r*1.22));
        float reach=.13+1.73*pow(r,.66)+top*(.16+.42*crown+.37*teeth);
        p.xz=polar(theta)*reach+wind*.14*r*r;
        p.y=.049+top*crown*(.89+.31*petal+teeth*1.57+.21*sin(theta*4.+3.*r));
        sz=vec2(0.);
        h=.18+.49*top+.072*sin(13.*theta+8.*r);
        alpha=fade(r)*crown;
      `,`
        float y=.5+.5*q.y;
        float bend=.04*sin(23.*q.x+5.*r)+.038*sin(47.*q.x-8.*r);
        float x=q.x*9.+.12*sin(7.*y);
        vec2 cell=vec2(fract(x)-.5,2.38*(y-.43-bend));
        float erosion=.075+.15*smoothstep(.22,.71,r)+.082*cos(7.*floor(x));
        float dist=length(cell)-erosion;
        float lip=.95-y+bend;
        float highlight=edge(.055,abs(lip-.034))+.69*edge(.044,abs(dist-.04));
        float striation=edge(.047,abs(cell.x-.21+.086*sin(8.*y)));
        col=mix(palette(h),tip,sat(highlight+striation*.44));
        alpha*=edge(0.,-lip)*(1.-edge(0.,dist))*(.44+.3*y+.27*highlight);
      `,5,144,true)
      if(!coarse&&!mod)emit(91,`
        r=fract(t*.79-.12*a);
        float theta=tau*c;
        p.xz=polar(theta)*(.38+2.56*r+.27*d)+wind*.14*r*r;
        p.y=.09+bell(r)*(.15+.45*e);
        sz=vec2(.052+.19*b,.041+.11*b);
        h=.7+.3*f;alpha=fade(r)*.89;
      `,bubbles,7)
      emit(216,`
        r=fract(t*.79-a*.137);
        float velocity=.64+1.87*c;
        float height=.43+2.27*e;
        p.xz=polar(tau*b)*(.22+velocity*r)+wind*.17*r*r;
        p.y=.05+bell(r)*height;
        if(code==301.||code==302.||code==309.||code==310.){p.y+=1.2*(1.-r);p.x+=r*1.6;}
        vec2 outflow=polar(tau*b)*velocity+wind*.34*r;
        vec3 dir=mat3(modelViewMatrix)*vec3(outflow.x,height*(4.-8.*r),outflow.y);
        angle=-atan(dir.x,dir.y+.00001);
        float radius=.018+.087*f*f;
        sz=vec2(radius,radius*(1.12+.31*length(dir.xy)));
        alpha=fade(r);
      `,drop,8);
      emit(19,`
        r=fract(t*.79-a*.08);
        float z=max(.0,r-v*.31);
        float sp=.9+1.45*c;
        p.xz=polar(b*tau)*(.13+sp*z)+wind*.17*z*z;
        p.y=.035+bell(z)*(.89+1.67*e);
        p.xz+=polar(b*tau+1.571)*w*(.05+.19*d)*sin(3.14159*v)*(1.-r);
        sz=vec2(0.);h=.37+.46*v;alpha=fade(r)*.89;
      `,foamBand,5,16);
    }
  } else if (kind==='rain'||kind==='snow') {
    const snow=kind==='snow', hail=id===60||id===61;
    const size=snow? (id===57?520:1110) : (id===51?710:1780);
    const fall=`
      float speed=${snow&&!hail?'.123+b*.108':'.94+b*.6'};
      r=fract(a+t*speed);
      p.xz=vec2((c-.5)*19.,(d-.5)*15.);
      vec2 drift=wind*.96;
      if(code==53.||code==58.||code==59.)drift+=vec2(3.8,1.);
      p.xz+=drift*(r-.5);
      p.y=9.*(1.-r)+.06;
      alpha=.54+.42*e;h=.55+.45*f;
    `;
    if(snow&&!hail) {
      emit(size,fall+`
        p.xz+=polar(t*1.78+c*tau)*(.13+.38*d)*turb;
        if(code==59.)p.y*=.19;
        angle=a*tau+t*d;sz=vec2(.026+.056*e*e)*(mode==2.?1.45:1.);
      `,`
        float a=abs(mod(atan(q.y,q.x)+tau/12.,tau/6.)-tau/12.);
        vec2 ray=l*polar(a);
        float trunk=length(ray-vec2(min(.81,ray.x),0.))-.081;
        vec2 limb=ray-vec2(.43,0.);
        vec2 axis=vec2(.78,.626);
        float branch=length(limb-axis*clamp(dot(limb,axis),0.,.31))-.056;
        float crystal=edge(0.,min(trunk,branch));
        col=mix(col,tip,crystal);
        alpha*=mode==0.?1.-smoothstep(.23,1.,l):sat(crystal+.36*(1.-l));
      `);
    } else if(hail) {
      emit(520,fall+`
        if(r>.79)p.y=.07+bell((r-.79)/.21)*.58*e;
        else p.y=9.*(1.-r/.79)+.07;
        sz=vec2(code==60.?.03+.036*e:.078+.084*e);
      `,drop);
    }else{
      emit(size,fall+`
        vec3 dir=mat3(modelViewMatrix)*vec3(-drift.x,9.,-drift.y);
        angle=-atan(dir.x,dir.y);
        sz=vec2(.008+.011*b,.089+.21*e);
        if(code==51.)sz*=.61;
        if(code==55.){sz=vec2(.073,.124)*(.5+e);p.z=4.;}
      `,id===55?drop:`
        float shaft=length(vec2(q.x,q.y-clamp(q.y,-.71,.66)))-.33*(1.18-.64*q.y);
        col=mix(col,tip,edge(.14,length(q-vec2(0.,-.59))));
        alpha*=edge(.0,shaft)*(.69-.31*q.y);
      `,7);
      emit(Math.floor(size/4),fall+`
        r=fract(a+t*speed+.42)/.42;
        alpha*=r>1.?0.:fade(r);
        p.y=.047;p.xz+=drift*(1.-fract(a+t*speed));
        sz=vec2(.07+.22*r);flatOnGround=true;
      `,ring,3);
    }
  } else if (kind==='wind'||kind==='leaves'){
    // Animated streamlines in the horizontal wind frame, with occasional curls.
    const gust=`
      vec2 dir=length(wind)>.001?normalize(wind):vec2(1.,0.);
      vec2 side=vec2(-dir.y,dir.x);
      float speed=.23+.036*length(wind)+.12*d;
      r=fract(a+speed*t);
      float u=(r-.5)*8.;
    `;
    if(kind==='wind'||id===103||id===104){
      emit(kind==='wind'?13:5,gust+`
        u+=(v-.5)*4.;
        float curl=smoothstep(-1.6,1.6,u)*tau;
        float amp=.24+.39*e;
        float thick=${film?'(.044+.089*b)':'(.014+.052*b)'}*w*bell(v);
        float puff=sin(1.48*u+6.*c+t)*.36;
        p.y=.72+b*3.1+(puff+amp*(1.-cos(curl)))*turb+thick;
        p.xz=dir*(u+sin(curl)*amp*turb)+side*((e-.5)*4.+.39*sin(u*.98+c*tau)-thick*.6);
        if(code==115.||code==146.)p.y*=.37;
        if(code==134.){p.x=sign(e-.5)*(3.+e);p.z=u;p.y=.55+b*4.+thick;}
        sz=vec2(0.);alpha=fade(r)*(.49+.38*c)*pow(bell(v),.46);
        h=.46+.53*v;
      `,film?`
        float a=n2(vec2(q.x*4.-time*2.35,k*47.));
        float w=q.y+.46*(a-.5);
        float n=n2(vec2(q.x*4.-time*3.1,w*7.+k*23.))*.65+.35*n2(vec2(q.x*9.-time*5.1,w*19.));
        col=mix(col,tip,.2+.46*n);
        alpha*=pow(max(.0,1.-abs(q.y)),1.6)*(.09+.4*n*n)+.16*exp(-abs(w)*56.)*a;
      `:`alpha*=edge(.99,abs(q.y));col=mix(col,tip,.45+.37*q.y);`,5,60);
    }
    if(film)emit(kind==='wind'?75:29,gust+`
      vec2 d2=dir*(u+.3*turb*sin(c*12.+t*2.))+side*(c-.5)*8.;
      p=vec3(d2.x,.22+(1.5+e*2.)*b+turb*.13*sin(t+u*1.7),d2.y);
      sz=vec2(1.46,.29)*(.43+.65*a);
      angle=.13*sin(3.*t+b*18.);
      h=.24+.6*e;alpha=fade(r)*.089;
    `,cloud,4)
    emit(kind==='wind'?82:110,gust+`
      float spinAngle=t*(1.3+b)+c*tau;
      p.xz=dir*u+side*((e-.5)*5.2+.67*turb*cos(spinAngle));
      p.y=.37+b*4.+.4*sin(u*1.5+f*tau)*turb;
      if(code==103.||code==574.||code==11.){
        p.xz=polar(tau*c+r*7.)*(.46+e*1.64)+wind*.17*r;
        p.y=.16+4.*r+.21*sin(spinAngle);
      }
      if(code==104.||code==94.||code==143.||code==236.)p.y=4.8*(1.-r)+.32*sin(spinAngle);
      angle=t*(1.8+c*3.)+b*tau;
      sz=vec2(.064+.084*f,.036+.05*f)*vec2(1.,.31+.69*abs(cos(spinAngle)));
      alpha=fade(r);h=b;
    `+(kind==='wind'?(film?'sz*=.18;':'sz*=.29;'):(film?'sz*=.77;':'')),kind==='wind'?glow:film?`
      float vein=q.y-.19*q.x*q.x;
      float xx=q.x;
      float grain=n2(q*32.+k*94.);
      float dist=abs(vein)*.92+xx*xx+grain*.11+.049*sin(xx*21.+vein);
      vec3 albedo=palette(.11+h*.53+.17*smoothstep(-.19,.06,vein));
      float grooves=fract(5.*(xx-abs(vein)*.58));
      float rib=(1.-smoothstep(.0,.13,grooves))*smoothstep(.0,.2,abs(vein));
      float spine=1.-smoothstep(.006,.065,abs(vein));
      float lit=.24+.42*grain+.21*sin(time*2.+k*11.)+.26*(1.-abs(xx));
      col=albedo*lit+tip*(rib*.11+spine*.24+.05*grain);
      if(code==104.||code==94.){dist=l+.31*max(0.,q.x-3.*abs(q.y));col=palette(.33+.5*h+.17*q.x)*lit;}
      if(code==133.||code==118.||code==137.)dist=max(abs(q.x),abs(vein))+.1*grain;
      if(code==144.||code==117.)dist=abs(vein)*2.1+q.x*q.x;
      alpha*=edge(.94,dist);
    `:`
      float bend=q.y-.19*q.x*q.x;
      float dist=abs(bend)*.98+q.x*q.x;
      col=palette(.06+h*.71+step(0.,bend)*.2);
      if(code==104.||code==94.){
        dist=l+.21*max(0.,q.x-3.*abs(q.y));col=palette(.23+.6*h+.23*q.x);
      }else if(code==133.||code==118.||code==137.)dist=max(abs(q.x),abs(bend));
      else if(code==144.||code==117.)dist=abs(bend)*2.1+q.x*q.x;
      else col=mix(col,tip,.55*edge(.06,abs(bend)));
      alpha*=edge(.93,dist);
    `,8);
  } else if(kind==='motes'||kind==='fireflies'||kind==='stars'){
    const bugs=kind==='fireflies',stars=kind==='stars';
    const drift=`
      r=fract(a+t*(.16+.14*e));
      vec2 orbit=polar(c*tau+t*(.51+.7*b));
      p.xz=orbit*(.5+2.35*d)+wind*.17*(r-.5)+polar(r*11.+b*tau)*.3*turb;
      p.y=.17+r*(2.49+2.2*f);
      if(code==150.){p.xz=polar(b*tau)*c*2.9;p.y=4.*a;r=a;}
      if(code==90.||code==950.)p.y=4.86-p.y;
      if(code==994.){p.xz*=.17;p.y*=.56;}
      h=.31+.55*e;
      alpha=fade(r)*(.69+.31*sin(c*tau+t*(2.7+3.*e)));
    `;
    if(bugs){
      emit(id===112?29:82,drift+`
        p.y=.62+2.5*d+.46*sin(t*1.92+a*tau);
        p.xz+=polar(5.*t+6.*e)*(.099+.21*turb);
        if(code==592.)p.xz=vec2((r-.5)*5.,.66*sin(r*7.)+.4*c);
        if(code==112.){angle=sin(a+t*3.)*.52;sz=vec2(.19*(.48+.52*abs(cos(12.*t+b*tau))),.16);}
        else sz=vec2(.09+.2*f);
      `,id===112?`
        float wing=length((abs(q)-vec2(.48,.37))*vec2(2.42,1.87));
        ${film?`
        wing+=.058*sin(24.*q.y)+.08*n2(q*19.);
        col*=.52+.19*cos(atan(abs(q.y),abs(q.x))*53.);
        `:''}
        float body=edge(.09,abs(q.x)+q.y*q.y*.21);
        col=mix(col,base,max(body,step(.74,wing)));
        col=mix(col,tip,edge(.16,length(abs(q)-vec2(.58,.55))));
        alpha*=sat(body+edge(.97,wing));
      `:`
        float g=max(0.,1.-l);
        col=mix(col,tip,smoothstep(.48,.88,g));
        ${film?`
        float flick=.71+.29*sin(time*5.27+k*61.);
        col=col*(1.+4.*exp(-l*23.))*flick;
        alpha*=edge(.056,l)+g*g*g*.37;
        `:`alpha*=edge(.17,l)+g*g*.91;`}
      `,9);
      if(id!==112){
        emit(28,drift+`
          p.y=.62+2.5*d+.46*sin(t*1.92+a*tau);
          sz=vec2(.42+.35*f);alpha*=.18;
        `,glow,6);
      }
    }else{
      if(film){
        emit(stars?82:234,drift+`
          angle=.23*cos(a*79.)+.072*sin(t*.4);
          sz=vec2(.066+d*d*d*.32)*(.25+.75*alpha);
          if(${stars?'false':'true'})sz*=.41;
          if(code==150.)angle=0.;
        `,`
          float center=exp(-31.*l);
          float diffraction=exp(-abs(q.y)*155.)*.49+exp(-abs(q.x)*127.)*.26;
          float n=pow(max(0.,1.-l),4.);
          col=mix(mid,tip,smoothstep(.03,.94,center))*(1.71+center*3.);
          alpha*=edge(.045,l)+n*.16+diffraction*sqrt(n);
        `,9)
        emit(36,drift+`
          angle=.2*t;sz=vec2(.45+b*.33);alpha*=.13;
        `,glow,6)
      }else{
      emit(stars?78:184,drift+(stars?`
        angle=.28*sin(t*2.+b*tau);sz=vec2(.16+.27*d*d)*(.33+.67*alpha);
      `:`sz=vec2(.037+.086*d*d);`),stars?star:ember,8);
      if(!stars)emit(18,drift+`sz=vec2(.14+.08*d);angle=.19*sin(t*1.34+c);`,star,9);
      }
    }
  } else if(kind==='waterfall'){
    const curtain=`
      float narrow=code==152.||code==175.||code==186.||code==187.||code==189.||code==190.||code==640.? .28:1.;
      float xx=(b-.5)*3.1;
      p.xz=vec2(xx*narrow,.45*(c-.5))+vec2(.05*sin(t*3.+xx*2.),.38*sqrt(r));
      p.y=.04+(1.-r)*4.68;
      p.xz+=wind*r*r*.053;
      if(code==155.&&r>.48)p.x+=sign(xx)*(r-.48)*.7;
    `;
    emit(34,`
      r=v;
    `+curtain+`
      p.x+=w*(.094+.11*e)*narrow+.038*cos(7.*r+t*2.3+c*14.)*turb;
      sz=vec2(0.);h=.21+.41*a+.14*v;alpha=.84;
    `,`
      float n=n2(vec2(q.y*1.4+k*83.,r*3.15-time*3.74));
      col=palette(h+.26*(n-.5)+.22*smoothstep(.81,.99,abs(q.y)));
      alpha*=smoothstep(.0,.08,r);
    `,4,18);
    emit(304,`
      r=fract(t*(1.08+.43*d)+a);
      r=r*(.34+.66*r);
    `+curtain+`
      angle=.04*wind.x*r;sz=vec2(.013+.026*d,.08+.56*e*r);
      h=.67+.33*f;alpha=fade(r)*.81;
    `,`alpha*=edge(.98,abs(q.x)+q.y*q.y);`,6);
    emit(58,`
      r=fract(a+t*(.53+.61*e));
      p.xz=vec2((c-.5)*3.,.34+(b-.5)*.8)+polar(d*tau)*.56*r+wind*.13*r;
      p.y=.07+.58*r;sz=vec2(.14+.36*r);h=.62+.35*f;alpha=fade(r)*.78;
    `,bubbles,7);
    droplets(111);
  } else if (kind==='fountain'){
    const arc=`
      float azimuth=(code==171.?floor(b*8.)/8.:b)*tau;
      float height=code==171.?2.47:(2.64+1.91*c);
      float span=code==171.?2.05:.36+1.48*d;
      if(code==172.){height=.82;span=1.65;azimuth=.51;}
      if(code==956.){height+=.52*cos(3.*t+b);span=1.88;}
      p.y=.05+bell(r)*height;
      p.xz=polar(azimuth)*(r*span)+wind*.21*r*r;
      if(code==956.) p.xz+=polar(floor(e*5.)*tau/5.)*1.29;
      p.xz+=polar(e*tau+r*7.)*.044*turb;
    `;
    emit(25,`
      r=v;
    `+arc+`
      p.xz+=polar(azimuth+1.57)*w*(.03+.09*a)*(1.-v*.56);
      sz=vec2(0.);h=.36+.23*b+.19*sin(33.*v-14.*t);alpha=.72;
    `,foamBand+`alpha*=1.-smoothstep(.61,.99,r);`,4,38);
    emit(231,`
      r=fract(a+t*(.64+.32*c));
    `+arc+`
      p.xz+=polar(f*tau)*r*.35;
      vec2 motion=polar(azimuth)*span+wind*.42*r;
      vec3 velocity=mat3(modelViewMatrix)*vec3(motion.x,height*(4.-8.*r),motion.y);
      angle=-atan(velocity.x,velocity.y+.00001);
      sz=vec2(.025+.051*c,.034+.11*d*abs(2.*r-1.));h=.55+.4*f;alpha=fade(r);
    `,drop,7);
    droplets(73);
  } else if (kind==='wave'){
    const river=[39,159,161,181,185,191,192].includes(id);
    if(river){
      emit(34,`
        p=vec3((v-.5)*5.1,.12+.04*sin(v*13.-4.*t+2.*i),(i-.5)*2.33+.13*w);
        p.z+=.35*sin(5.*v+t*.45)+wind.y*.045*v;
        sz=vec2(0.);alpha=fade(v);h=.13+b*.36;
      `,`
        float n=n2(vec2(q.x*4.-time*2.1,k*81.+q.y*.5));
        col=palette(h+.19*n+.42*smoothstep(.72,.93,n));
      `,4,35);
      emit(93,`
        r=fract(a+.86*t);p=vec3((r-.5)*5.1,.18+.06*sin(r*13.-4.*t+2.*c),(c-.5)*2.33);
        p.z+=.35*sin(5.*r+t*.45)+wind.y*.045*r;
        sz=vec2(.09+.21*d,.019+.04*b);flatOnGround=true;alpha=fade(r);h=.66+.28*e;
      `,`alpha*=edge(.88,l);`,5);
    }else{
      // Curling sheet parameterised across the crest, then from trough to lip.
      const crest=`
        float z=p.z;
        float water=1.+.11*sin(z*3.+t*3.)+.06*sin(z*7.-t*4.)*turb;
        float curl=smoothstep(.57,1.,u);
        p.x=(r-.5)*4.41-.94*sin(u*4.32)+.64*curl+.09*wind.x+.08*sin(z*5.+t*4.)*curl;
        p.y=.06+water*(1.-cos(u*3.87))*1.42-.59*curl*curl;
      `;
      emit(16,`
        r=fract(t*.47);
        float u=v;
        p.z=(i-.5)*4.76+w*.17;
      `+crest+`
        sz=vec2(0.);h=.14+.46*v+.12*a;alpha=fade(r)*.89;
      `,`
        float u=.5+.5*q.x;
        float n=n2(vec2(q.x*5.-3.*time,k*10.+q.y*.6));
        float vein=q.y+.17*sin(11.*u+4.*time+k*9.)+.36*(n-.5);
        float glint=edge(.062,abs(vein-.32))+.55*edge(.046,abs(vein+.48));
        float crest=smoothstep(.66,.93,u+.27*(n-.5));
        float flecks=edge(.19,length(vec2(fract(u*12.-1.8*time)-.5,vein-.35)));
        col=palette(h*.7+.21*n+.16*glint+.42*crest)+tip*flecks*crest;
        alpha*=smoothstep(0.,.09,u);
      `,5,39);
      if(!coarse)emit(56,`
        r=fract(t*.47);
        float u=.72+.22*c;
        p.z=(i-.5)*4.77;
      `+crest+`
        p.y+=.14+.09*sin(8.*t+14.*i);
        sz=vec2(.14+.21*e,.11+.15*b);
        angle=.36*sin(3.*t+i*6.);alpha=fade(r)*.78;
      `,bubbles,6);
      emit(191,`
        r=fract(t*.47);
        float u=.69+.19*f;
        p.z=(c-.5)*4.84;
      `+crest+`
        float v2=fract(a+1.65*t);
        float height=.26+.76*e;
        p.x+=v2*(1.15+d);p.y+=bell(v2)*height-v2*v2*2.08;
        p.xz+=wind*.18*v2*v2;
        vec3 velocity=mat3(modelViewMatrix)*vec3(1.15+d,height*(4.-8.*v2)-4.16*v2,.0);
        angle=-atan(velocity.x,velocity.y+.00001);
        sz=vec2(.017+.071*b*b,.026+.145*b*abs(2.*v2-1.));alpha=fade(v2)*fade(r);h=.62+.38*f;
      `,drop,7);
    }
  } else if (kind==='flame'){
    // A hollow flame front, torn tips, individual tongues, sparks and floor light.
    const jet=[233,405,420].includes(id), candle=id===205;
    emit(1,`
      flatOnGround=true;p.y=.049;
      sz=vec2(code==205.?.84:2.08)*(1.+.037*sin(t*11.));h=.51;
      if(code==405.||code==420.||code==233.)p.x=-1.52;
    `,glow,2,1,true);
    const firePath=`
      p.xz=polar(tau*c)*(.79-.59*r)*e+wind*.29*r*r;
      p.xz+=polar(2.6*t+a*tau+6.*r)*(.03+.19*r)*turb;
      p.y=.11+r*(1.85+1.93*b);
      float span=(1.-r*.78)*(.33+.47*d);
      angle=atan(-.21*wind.x*r+.19*sin(4.*r+t*3.+e*13.),1.);
      if(code==205.||code==201.){p.xz*=.38;span*=.59;p.y*=.77;}
      if(code==435.)p.x+=sign(f-.5)*.81;
      if(code==233.||code==405.||code==420.){
        p=vec3(r*4.58-2.2,1.43+p.x*(.21+1.45*r),p.z);
        angle-=1.571;span*=.67+1.18*r;
      }
      sz=vec2(span,span*1.98);
    `;
    emit(candle?10:29,`
      r=fract(a+t*(.74+.48*b));
    `+firePath+`
      alpha=fade(r)*.89;
    `,`
      float y=.5+.5*q.y;
      vec2 xy=vec2(q.x*1.84+k*61.,y*3.48-2.7*time);
      float n=.66*n2(xy)+.34*n2(xy*2.35+time*.33)-.5;
      float swish=.14*sin(6.*y+time*4.9+k*7.)*y;
      float width=abs(q.x+swish)+.11*y;
      float d=width+.82*q.y*q.y+.37*y+n*.52;
      float heat=sat(1.-.7*d-.5*r);
      if(mode==2.)heat=floor(heat*4.)*.33;
      col=code==424.?palette(1.-heat):palette(heat);
      alpha*=mode==0.?sat((1.-d)*1.62):edge(.92,d);
    `,6);
    emit(candle?6:15,`
      r=fract(a+t*(.85+.22*b));
    `+firePath+`
      p.y*=.71;p.z+=.13;sz*=.69;alpha=fade(r);
    `,`
      float x=q.x+.21*sin(time*6.+q.y*4.+k*23.);
      float dist=abs(x)*1.13+q.y*q.y*.83+.34*q.y;
      col=palette(.93-.36*r-.17*dist);
      alpha*=mode==0.?sat(1.-dist):edge(.69,dist);
    `,7);
    if(!mod&&!jet&&!candle)embers(51);
  } else if (kind==='sparks'){
    if(mod||id===13||id===99||id===130||id===239||id===449||id===547)embers(mod?183:225);
    else{
      emit(220,`
        r=fract(a+t*(.84+.52*e));
        vec2 direction=polar(b*tau);
        float speed=1.38+1.69*d, elevation=1.4+1.6*c;
        p.xz=direction*r*speed+wind*.15*r*r;
        p.y=1.14*(1.-r)+bell(r)*elevation;
        if(code==37.||code==289.){p.y*=.46;p.x+=1.36*r;}
        vec3 dir=mat3(modelViewMatrix)*vec3(direction.x*speed,elevation*(4.-8.*r)-1.14,direction.y*speed);
        angle=-atan(dir.x,dir.y);
        sz=vec2(.047+.038*f,.09+.052*length(dir.xy))*(1.-r*.68);
        h=.53+.42*b;alpha=fade(r);
      `,ember,9);
      emit(1,`
        p.y=code==37.||code==289.?.53:1.13;
        sz=vec2(1.05,.92)*(.89+.099*cos(21.*t));h=.72;
      `,glow,8,1,true);
    }
  } else if(kind==='burst'){
    const blast=`
      float pulse=fract(.67*t);
      float stepId=code==418.?floor(c*3.):0.;
      r=fract(pulse-.15*stepId-.084*b);
      float reach=1.-pow(1.-r,3.);
      vec2 dir=polar(a*tau);
      float height=1.36;
      float speed=1.13+1.83*d;
      p.xz=dir*speed*reach+wind*.23*r*r;
      if(code==418.)p.x+=1.76*(stepId-1.);
      p.y=height*(1.-r)+bell(r)*(.22+2.54*e);
      alpha=fade(r);
    `;
    emit(178,blast+`
      vec3 velocity=mat3(modelViewMatrix)*vec3(dir.x*speed,2.4*e-.42-r*1.43,dir.y*speed);
      angle=-atan(velocity.x,velocity.y);
      sz=vec2(.063+.084*b,.17+(1.-r)*.83*f)*(1.-.63*r);
      h=.78-.43*r+.25*d;
    `,`
      float dist=abs(q.x)+abs(q.y)*.86;
      col=mix(col,tip,edge(.34,dist));
      alpha*=edge(.81,dist);
    `,8);
    emit(26,blast+`
      p.xz*=.59;p.y*=.88;sz=vec2(.29+.74*r);angle=a*tau+t;
      alpha*=1.-r;h=.81-.67*r;
    `,cloud,5);
    emit(1,`
      r=fract(.67*t);p.y=1.37;sz=vec2(.36+2.6*pow(r,.43));
      h=.88;alpha=max(0.,1.-1.4*r);angle=r*1.4;
    `,star,10,1,true);
  } else if(kind==='shards'){
    // A pair of pyramids per fragment, with distinct front/back facets and
    // gravity, followed by a small, damped bounce.
    emit(94,`
      r=fract(.64*t-.14*b);
      float az=tau*a, width=.042+.138*d*d, height=width*(1.38+1.28*f);
      ${film?'width*=.24+.78*f*f;height*=.39+.81*e*e;':''}
      vec2 dir=polar(az);
      float fall=min(r/.78,1.);
      p.xz=dir*(.26+2.41*c)*pow(r,.71)+wind*.12*r*r;
      p.y=1.2*(1.-fall)+bell(fall)*(.48+2.34*e)+.11;
      if(r>.78)p.y+=bell((r-.78)/.22)*.39*e;
      if(code==120.||code==584.||code==643.){
        r=fract(a+t*.19);
        p.xz=polar(t*1.27+tau*d)*(.33+1.69*b)+wind*.1*r;
        p.y=.28+4.18*r;
      }
      if(code==635.||code==452.||code==391.){
        height*=1.71;
        p.x=(r-.5)*5.7;p.y=1.61+(e-.5)*2.8*r;
      }
      float phi=v*tau+r*7.+c*tau;
      vec3 point=vec3(cos(phi)*width,0.,sin(phi)*width);
      if(w>0.)point=vec3(0.,height,0.);
      point.xy=spin(r*8.+az)*point.xy;
      point.yz=spin(4.*r+d*tau)*point.yz;
      p+=point;h=.24+.39*b+.2*cos(phi)+.1*w;sz=vec2(0.);
      alpha=fade(r);
    `,`
      ${film?`
      vec3 norm=normalize(cross(dFdx(vec3(q,h)),dFdy(vec3(q,h)))+vec3(.00001));
      float noise=n2(q*28.+k*79.);
      float streak=abs(sin(h*17.+time*2.41));
      float edgeF=pow(streak,34.)*pow(abs(norm.z),6.);
      col=palette(.23+.56*h)*(.16+.48*noise+.23*abs(norm.y))+tip*(.08+edgeF*1.54);
      `:`col=palette(h+.18*step(.5,q.y));`}
      if(code==219.)col=.53+.47*cos(k*tau+vec3(0.,2.1,4.2));
    `,7,5);
    emit(72,`
      r=fract(.64*t-.12*b);
      p.xz=polar(tau*a)*(1.+1.86*e)*r+wind*.11*r;
      p.y=1.17*(1.-r)+bell(r)*(.13+1.97*c);
      sz=vec2(.023+.05*b);h=.73+.26*f;alpha=fade(r);angle=a*tau+6.*r;
    `,`alpha*=edge(.91,abs(q.x)+abs(q.y));`,8);
  }
  return (t,wx=0,wz=0) => {
    u.time.value=t;
    u.wind.value.set(wx,wz);
  };
}
