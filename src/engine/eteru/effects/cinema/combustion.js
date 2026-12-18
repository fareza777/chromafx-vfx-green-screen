import * as T from 'three'
import {chainDelay} from '../../engine/events/flames.js'

// One fetch per 3D noise sample. The second channel stores the adjacent
// z-slice in a staggered lattice, giving continuous advection in all axes.
function thermalLattice(){
  const data=new Uint8Array(256*256*2)
  let s=347
  for(let i=0;i<data.length;i+=2){
    s=Math.imul(s,1664525)+1013904223|0
    data[i]=s>>>24
  }
  for(let j=0;j<256;j++)for(let i=0;i<256;i++)
    data[2*(i+256*j)+1]=data[2*(((i+37)&255)+256*((j+17)&255))]
  const tex=new T.DataTexture(data,256,256,T.RGFormat)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

export function combustion(group,recipe){
  const {kind,id,seed=id,colors,density=1,turbulence=1,mod=false,sourceKind=kind}=recipe
  const is=(...a)=>a.includes(id)
  const blast=sourceKind==='burst', smoke=kind==='smoke', mist=kind==='mist', dust=kind==='dust'
  const chain=blast&&id===418
  const lod=recipe.quality==='eco'?Math.max(2,recipe.lod|0):Math.max(0,recipe.lod|0)
  const jet=is(233,405,420), candle=is(205), torch=is(201), narrow=is(139,202)
  const storm=is(67,116,581), low=is(1,2,3,7,12,17,27,34,36,47,50)
  const physical=is(217,319,343,397,567,571)
  const tints=colors.map(v=>new T.Color(v))
  const hot=tints[1].r>tints[1].b*1.7 && tints[1].r>.62
  const luminous=hot&&!physical&&!dust
  const uniforms={
    detail:{value:lod},seconds:{value:0}, air:{value:new T.Vector2()}, turbulence:{value:turbulence},
    shade:{value:tints[0]}, tint:{value:tints[1]}, bright:{value:tints[2]},
    extra:{value:mod?1:0},period:{value:is(375,376,377)?1.7:id===418?1.48:2.86},
    ember:{value:luminous?1:0}, ident:{value:id}, origin:{value:(seed%32749)*.0123}
  }
  let seed32=(seed^Math.imul(id,2246822519))>>>0
  const random=()=>((seed32=Math.imul(1664525,seed32)+1013904223>>>0)/4294967296)
  const header=`
    uniform vec3 shade,tint,bright;
    uniform float detail,seconds,turbulence,extra,period,ember,ident,origin;
    uniform vec2 air;
    varying vec2 uv0;
    varying float localEvent;
    varying vec4 life,patchData;
    const float tau=6.28318530718;
    float sat(float x){return clamp(x,0.,1.);}
    vec2 polar(float a){return vec2(cos(a),sin(a));}
    mat2 rot(float a){vec2 z=polar(a);return mat2(z.x,z.y,-z.y,z.x);}
    float ageAt(float t){return fract(t/period)*period;}
    float pulse(float t){return .91+.053*sin(t*12.7)+.043*sin(25.3*t)+.03*sin(5.1*t);}
    vec3 temp(float heat){
      float a=sat(heat);
      vec3 cool=mix(shade*.28,tint*1.19,smoothstep(.02,.74,a));
      vec3 warm=mix(cool,bright*vec3(2.4,1.53,.76),smoothstep(.72,1.09,a));
      vec3 palette=mix(cool,bright*1.76,smoothstep(.64,1.09,a));
      return mix(palette,warm,ember)*(1.+2.65*max(0.,heat-.75));
    }
  `
  const noise=`
    uniform sampler2D lattice;
    float n(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 c=texture2D(lattice,(i.xy+f.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
      return mix(c.x,c.y,f.z);
    }
    const mat3 twist=mat3(.00,.8,.60,-.8,.36,-.48,-.60,-.48,.64);
    float field(vec3 p){
      float f=n(p)*.485;
      p=twist*p*2.08+13.81;
      f+=n(p)*.257;
      if(detail>=3.)return .5+(f-.371)*1.12;
      p=twist*p*2.06+7.13;
      f+=n(p)*.138;
      if(detail>=2.)return .5+(f-.44)*1.06;
      p=twist*p*2.04+31.7;
      f+=n(p)*.077;
      p=twist*p*2.03+12.6;
      return f+n(p)*.043;
    }
  `
  function draw(count,order,vs,fs,{add=false,textured=true,segments=1}={}){
    if(textured&&!uniforms.lattice)uniforms.lattice={value:thermalLattice()}
    const rows=segments===1?1:Math.max(9,Math.ceil(segments*[1.69,1.25,.84,.56][Math.min(3,lod)]))
    const base=new T.PlaneGeometry(2,2,1,rows)
    const g=new T.InstancedBufferGeometry().copy(base)
    base.dispose()
    const budget=count>5&&lod>=2?.68:1
    const num=chain?3*Math.max(1,Math.round(count*budget*.48)):Math.max(1,Math.round(count*budget))
    g.instanceCount=num
    const a=new Float32Array(num*4),b=new Float32Array(num*4)
    for(let i=0;i<num;i++){
      a.set([random(),random(),random(),random()],i*4)
      b.set([random(),random(),(i+.5)/num,i],i*4)
    }
    g.setAttribute('jitter',new T.InstancedBufferAttribute(a,4))
    g.setAttribute('params',new T.InstancedBufferAttribute(b,4))
    const mat=new T.ShaderMaterial({
      uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
      blending:add?T.AdditiveBlending:T.NormalBlending,
      vertexShader:header+`
        attribute vec4 jitter,params;
        vec4 mv(vec3 p){return modelViewMatrix*vec4(p,1.);}
        float scaleOf(){return length(modelViewMatrix[0].xyz);}
        void main(){
          float t=seconds,evt=ageAt(t),a=jitter.x,b=jitter.y,c=jitter.z,d=jitter.w;
          float e=params.x,f=params.y,i=params.z,j=params.w;
          ${chain?`
            float lane=mod(j,3.);
            float local=evt-period*lane*${chainDelay};
            evt=max(0.,local);
          `:''}
          localEvent=evt;
          vec3 pos=vec3(0.);
          uv0=position.xy;life=vec4(0.);patchData=jitter;
          vec2 offset=vec2(0.);
          ${vs}
          ${chain?`
            pos.x+=1.76*(lane-1.);
            if(local<0.)life.x=0.;
            else life.x*=smoothstep(.0,.026,local);
          `:''}
          if(life.x<.0009){gl_Position=vec4(3.,3.,3.,1.);return;}
          vec4 view=mv(pos);
          view.xy+=offset*scaleOf();
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:header+(textured?noise:'')+`
        void main(){
          float t=seconds,evt=localEvent;
          vec2 q=uv0;
          float fade=life.x,age=life.y,s=life.z,h=life.w;
          float alpha=0.;
          vec3 col=vec3(0.);
          ${fs}
          if(alpha<.001)discard;
          gl_FragColor=vec4(max(col,vec3(0.)),sat(alpha));
          #include <colorspace_fragment>
        }`
    })
    const mesh=new T.Mesh(g,mat)
    mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name='Thermal transport · '+kind
    group.add(mesh)
  }

  // Geometric ribbons are bent along the advective flow, keeping the bases
  // attached to the emitter at every camera angle, even during strong winds.
  if(kind==='flame'){
    const thin=candle||torch
    const height=mod?(blast?3.72:2.45):candle?2.25:torch?3.3:jet?5.8:is(208)?2.4:is(222,204)?5.38:4.7
    const spread=mod?(blast?1.38:.39):candle?.03:torch?.19:is(222,207,208)?1.48:jet?.12:.87
    const width=mod?(blast?1.17:.54):candle?.32:torch?.57:jet?1.35:1.04
    const f=x=>Number(x).toFixed(3)
    const vent=jet?`
      pos.x=-2.94+g*extent;
      pos.y=1.52+pos.y*.09+g*g*.91;
      pos.yz+=vec2(.21*sin(g*18.-t*9.),.23*cos(g*15.-t*7.))*g*turbulence;
      vec3 along=vec3(1.,.04+g*.26,.08);
      radius*=.23+1.39*g;
    `:`
      pos.y=.024+g*extent;
      vec3 along=vec3(air.x*.042*g,1.,air.y*.042*g);
    `
    draw((thin?2.4:mod?2.8:5.7)*Math.pow(density,.57)+1,7,`
      float g=uv.y;
      float time=t*(${candle?'.49':'1.'});
      float angle=tau*fract(j*.381966+origin);
      float root=pow(i,.77);
      float lift=1.-root*.54;
      float extent=${f(height)}*lift*(.94+.08*b+.047*sin(time*4.+angle));
      float phase=angle+g*6.-time*6.7;
      pos.xz=polar(angle)*(${f(spread)}*root*(1.-.33*g));
      ${is(435)?'pos.x+=mod(j,2.)<.5?-.79:.79;':''}
      float radius=(.64+.44*c)*${f(width)}*(.78+.54*g);
      float stride=radius*g*(.33+.36*g)*turbulence;
      pos.xz+=stride*(.64*polar(phase)+.32*polar(time*3.6+angle+g*12.));
      pos.xz+=air*extent*g*g*(${candle?'.025':'.056'});
      ${vent}
      vec3 tangent=mat3(modelViewMatrix)*along;
      vec2 side=vec2(tangent.y,-tangent.x)/max(.18*scaleOf(),length(tangent.xy));
      offset=position.x*side*radius;
      if(length(side)<.95)offset.y+=position.x*radius*(1.-length(side));
      life=vec4(1.-.18*i,g,137.*d+a*17.,.12+.87*e);
    `,`
      float x=q.x,y=age;
      float tm=t*(.84+.32*h)*${candle?'.55':'1.'};
      vec3 p=vec3(2.4*x,3.8*y-tm*3.45,s+tm*.92);
      float tease=.49+.47*turbulence;
      vec3 bend=vec3(n(p*.88),n(p*.94+8.1),n(p*.68+21.4))-.5;
      p+=bend*tease;
      float curls=field(p*1.4);
      float lace=n(p*5.7+bend*3.3);
      float fine=.5;
      if(detail<2.){
        float footprint=max(fwidth(p.x),fwidth(p.y));
        fine=mix(n(p*15.3+s),.5,smoothstep(.03,.13,footprint));
        // Secondary advection tears the outer sheet into translucent tendrils.
        vec3 micro=twist*p*4.38+vec3(lace*1.6,-tm*.81,bend.x*3.1);
        curls+=(n(micro)-.5)*.117;
        lace=mix(lace,n(micro*1.76+curls),.23);
      }
      float lean=x+(.32+.45*y)*(curls-.49)*tease+.11*bend.x;
      float root=1.-smoothstep(.0,.32,y);
      float pillar=abs(lean)*(.91+.42*y);
      float taper=.64+.11*sin(y*5.4)-.66*y-.09*root;
      float ridges=(curls-.49)*(.86+.18*y)+bend.x*.22+.052*(lace-.5);
      float body=taper-pillar+ridges*tease;
      float rim=1.-smoothstep(.018,.28,abs(body));
      float shreds=smoothstep(.47,.86,lace+fine*.12);
      float tongues=smoothstep(-.13,.22,body+.06*(fine-.5));
      float heat=.61+.34*body-.46*y+.28*(curls-.5)+.22*rim+.18*shreds-.13*root;
      heat+=.048*sin(3.1*tm+s)+.36*(1.-smoothstep(.0,.57,y))*(1.-abs(x));
      float airGap=.32+.68*smoothstep(.16,.62,curls+.08*(fine-.5)+.2*root);
      float veil=exp(-abs(body-.018)*9.4)*smoothstep(.34,.79,lace+.14*(fine-.5));
      float original=smoothstep(-.19,.15,body)*(.22+.58*airGap)+rim*shreds*.23+veil*.153;
      heat+=veil*(.12+.11*y)-.081*(1.-airGap);
      alpha=original*fade*(1.-smoothstep(.73,.995,abs(x)))*(1.-smoothstep(.66,1.,y));
      alpha*=smoothstep(.0,${blast?'.136':'.057'},y+(.11*curls-.057)*smoothstep(.0,.027,y));
      ${blast?'alpha*=1.-smoothstep(.58,2.1,evt);':''}
      col=temp(heat)*pulse(tm)*(.74+.39*tongues);
      col+=tint*veil*(.41+.34*shreds)+bright*.22*exp(-16.*abs(body+.012))*shreds;
      ${is(424,784)?'col=mix(shade*.18,col*1.65,rim*rim);alpha=sat(alpha*1.58);':''}
    `,{segments:24})
    // Tiny, broken incandescent fissures in the fuel bed.
    if(!mod&&!jet&&!thin&&!is(435)){
      draw(1,3,`
        pos=vec3(position.x*1.96,.019,position.y*1.54);
      `,`
        float d=length(q);
        if(d>1.)discard;
        vec3 p=vec3(q*9.,origin);
        float emberBed=field(p);
        float fissure=pow(1.-abs(2.*n(p*4.9+emberBed)-1.),4.);
        float bed=(emberBed+.56*fissure)*(.82+.18*n(p*1.8+t*1.21));
        alpha=(1.-smoothstep(.34,.95,d+.43*(emberBed-.5)))*.92;
        col=temp(max(.0,bed-.15))*bed*.72+shade*.027;
      `)
    }
  }
  // Rolling billows. Signed turbulence distorts the extinction volume first,
  // then both its pseudo-normal and the firelight occlusion come from that field.
  function billows(type,count,move,opacity){
    const puff=type==='detonation', fog=type==='mist', dusting=type==='dust'
    draw(Math.max(4,count*Math.sqrt(density)),puff?6:4,`
      float cycle=fract(i+t*.224);
      float angle=tau*(c+origin);
      float rad=.5,fall=1.;
      vec2 skew=vec2(1.);
      ${move}
      float roll=(c-.5)*2.1*cycle*turbulence;
      float shapeNoise=.9+.26*e;
      offset=position.xy*rad*skew*shapeNoise;
      life=vec4(fall,cycle,173.*c+61.*b,roll);
      patchData=vec4(a,b,pos.y,rad*skew.y*shapeNoise);
    `,`
      if(fade<.003||dot(q,q)>1.)discard;
      float localY=patchData.z+q.y*patchData.w;
      vec2 uv=rot(h)*q;
      float phase=(.46+.33*patchData.x)*t;
      vec3 p=vec3(uv*2.74,s+phase*.57);
      p.y-=phase*.6;
      float wobble=.84+.64*turbulence;
      vec3 roll=vec3(n(p*.88),n(p*.94+15.2),n(p*.69+7.13))-.48;
      p+=roll*wobble;
      float f=field(p*1.52);
      float l=length(uv+roll.xy*.37);
      float edge=.65-l+.81*(f-.5)+.19*roll.z;
      float a=smoothstep(-.19,.47,edge)*(1.-smoothstep(.76,1.,length(q)));
      float volume=a*(.6+.77*f);
      float scatter=.0;
      if(detail<2.){
        // Two additional samples along the light vector estimate local optical
        // depth. Gradients below give the near side its smaller self-shadow.
        vec3 incident=vec3(-.25,.37,.11);
        vec3 sampleAt=p*1.52;
        float extinction=.64*n(sampleAt+incident)+.36*n(sampleAt+incident*2.7);
        float shell=1.-smoothstep(.036,.4,abs(edge));
        float wisp=n(sampleAt*3.92+roll*2.19);
        scatter=sat(.49+1.66*(f-extinction)+.53*(wisp-.5));
        volume*=.93+.26*shell*wisp+.1*scatter;
      }
      vec3 normal=normalize(vec3(q+roll.xy*.72,sqrt(max(.0,1.-dot(q,q)))));
      vec2 grad=clamp(vec2(dFdx(f),dFdy(f))*min(49.,.32/max(.001,fwidth(q.x))),-.75,.75);
      float light=sat(.49+dot(normal,vec3(-.44,.63,-.16))+dot(grad,vec2(.26,-.36))-.21*a);
      float rim=1.-abs(normal.z);
      float direct=.22+.53*light+.28*rim+.26*f;
      if(detail<2.)direct*=.68+.54*scatter+.12*rim;
      volume=1.-exp(-1.39*volume);
      
      alpha=volume*fade*${opacity.toFixed(3)}*(1.+.093*min(detail,3.));
      alpha*=smoothstep(-.03,.095,localY);
      ${puff?`
        float core=.81-1.53*age+1.26*(f-.51)-.76*l+.38*roll.y;
        float fire=smoothstep(-.026,.22,core);
        vec3 soot=mix(tint*.16,vec3(.029,.024,.021),ember);
        vec3 cloud=soot*direct+vec3(.083,.065,.044)*light*(.28+rim+age);
        float heat=.34+.84*core+.21*light+.46*(f-.5);
        col=mix(cloud,temp(heat)*(.69+.44*direct),fire);
        col+=tint*(.31+.69*scatter)*exp(-abs(core-.04)*11.)*1.53;
        col+=tint*.12*pow(max(0.,1.-age),3.)*rim;
      `:fog?`
        col=(tint*.67+bright*.15)*(.52+.61*direct);
        alpha*=.63+.58*f;
      `:dusting?`
        col=mix(shade,tint,.22+.38*light)*(.54+.55*direct);
        col+=bright*.081*pow(light,3.);
      `:`
        vec3 ash=mix(shade*.79+tint*.36,vec3(.025,.02,.018),ember);
        vec3 silver=mix(bright,vec3(.52,.56,.64),ember);
        col=ash*(.21+.54*direct)+silver*.23*(.08+light*light+rim*.64)*(.59+.51*f);
        col+=silver*.14*scatter*rim*(.7+light);
        float embers=ember*exp(-max(0.,localY)*.89);
        col+=tint*embers*(.19+light*.23+rim*.17)*pulse(t);
        ${blast?'col+=tint*exp(-3.48*evt)*direct;':''}
      `}
    `)
  }
  if(smoke||mist){
    let motion=`
      rad=(.51+cycle*1.12)*(.86+.5*d);
      pos.y=.089+5.1*cycle;
      pos.xz=polar(angle)*(.095+.45*cycle)*e;
      pos.xz+=polar(2.4*t-7.6*cycle)*.23*turbulence*cycle;
      pos.xz+=air*cycle*cycle*.56;
      fall=smoothstep(.0,.048,cycle)*(1.-smoothstep(.51,1.,cycle));
    `
    if(narrow)motion=`
      rad=(.09+.54*cycle)*(.69+.5*d);
      pos.y=.25+cycle*4.29;
      pos.xz=polar(angle)*.1*f+air*cycle*cycle*.34;
      pos.xz+=polar(2.6*t-10.4*cycle)*.25*cycle*turbulence;
      fall=smoothstep(.0,.065,cycle)*(1.-smoothstep(.46,1.,cycle));
    `
    if(mod&&sourceKind==='flame')motion+=`
      pos.y=.91+pos.y*.91;
      pos.xz*=1.34;
      rad*=1.14;
      fall*=smoothstep(.07,.31,cycle);
    `
    if(mod&&sourceKind==='projectile')motion+=`
      pos*=.72; rad*=.58;fall*=.8;
    `
    if(is(66,91,509))motion=`
      rad=1.84+c;
      pos=vec3((d-.5)*10.,3.41+e*1.12,(f-.5)*4.);
      pos.xz+=air*(cycle-.5)*.8;
      skew=vec2(1.37,.78);
      fall=sin(cycle*3.14159);
    `
    if(mist&&!is(123,140))motion=`
      cycle=fract(a+t*(.112+.034*e));
      pos=vec3((d-.5)*9.,.23+.46*e+.37*cycle,(f-.5)*6.8);
      pos.xz+=air*(cycle-.5)*1.44;
      rad=1.05+1.6*cycle;
      skew=vec2(1.68,.46);
      fall=smoothstep(.0,.19,cycle)*(1.-smoothstep(.69,1.,cycle));
    `
    if(is(125,126,232,460)||jet)motion=`
      rad=(.14+1.11*cycle)*(.84+.52*d);
      pos=vec3(-2.56+cycle*5.2,1.68+cycle*.6,0.);
      pos.yz+=polar(angle)*cycle*.76*e;
      pos.xz+=air*cycle*cycle*.41;
      fall=smoothstep(.0,.09,cycle)*(1.-smoothstep(.43,1.,cycle));
    `
    if(mod&&sourceKind==='dust')motion=`
      rad=.31+cycle*.66;
      pos.xz=polar(angle)*cycle*1.64+air*cycle*.27;
      pos.y=.1+.72*cycle;
      fall=sin(cycle*3.14159);
    `
    if(blast)motion=`
      cycle=evt/period;
      float expansion=1.-exp(-cycle*7.);
      rad=.43+expansion*(.71+.91*e);
      pos.xz=polar(angle)*(.41+.91*e)*expansion+air*cycle*cycle*.59;
      pos.y=.23+expansion*(.49+1.33*f)+cycle*2.36;
      fall=smoothstep(.0,.16,cycle)*(1.-smoothstep(.4,.99,cycle));
    `
    billows(mist?'mist':'smoke',mod?13:mist?19:narrow?32:22,motion,mod?.48:mist?.34:narrow?.68:.84)
  }
  if(dust||kind==='burst'){
    billows('dust',storm?24:low?26:19,storm?`
      pos=vec3((d-.5)*11.,.11+e*e*4.,(f-.5)*5.);
      pos.x+=4.*(cycle-.5);
      pos.xz+=air*(cycle-.5)*2.;
      rad=1.19+1.54*cycle;
      skew=vec2(1.36,.71);
      fall=sin(cycle*3.14159);
    `:`
      cycle=${blast?'evt/period':'fract(t*.57)'};
      cycle=max(.0,cycle-.08*b);
      float expansion=1.-exp(-cycle*5.);
      float range=${blast?'3.47':low?'1.63':'2.52'};
      rad=(.23+expansion*.92)*(.67+.65*f);
      pos.xz=polar(angle)*range*(.4+.73*d)*expansion;
      pos.xz+=air*cycle*cycle*.28;
      pos.y=.09+cycle*(.31+.8*e);
      ${low&&!blast?`
        float eddy=sin(3.*angle+2.3*expansion);
        rad*=.58+.24*e;
        pos.y+=.32*expansion*(.6+eddy);
        pos.xz+=polar(angle)*expansion*(.63*eddy+.21*e);
        pos.x+=cycle*.67;
      `:''}
      ${is(214,215,250)?'pos.y=4.83-4.52*cycle;':''}
      skew=vec2(1.24,.66);
      fall=smoothstep(.0,.053,cycle)*(1.-smoothstep(.24,.91,cycle));
    `,blast?.47:low?.61:.79)
  }
  if(kind==='burst'){
    draw(1,8,`
      pos.y=.81;
      offset=position.xy*(3.25+evt*1.48);
      life.x=exp(-evt*7.9);
    `,`
      float d=length(q);
      float ray=exp(-abs(q.y)*71.-abs(q.x)*4.);
      float optics=exp(-d*6.37)+.19*ray;
      col=bright*5.4;
      alpha=fade*optics*(1.-smoothstep(.31,.94,d));
    `,{add:true,textured:false})
    if(!physical)billows('detonation',17,`
      cycle=max(0.,evt-.051*a)/(period*(.62+.31*c));
      float k=1.-exp(-cycle*9.);
      pos.xz=polar(angle)*k*(.28+1.56*b)+air*.47*cycle*cycle;
      pos.y=.41+k*(.31+1.76*(1.-b)+.77*e)+cycle*1.67;
      rad=.29+(1.27+.54*b)*k;
      fall=1.-smoothstep(.28,.92,cycle);
    `,1.15)
  }
  // Thin outer compression wave with a slower, drifting dust wake.
  if(kind==='burst'&&lod<3&&is(49,217,221,377,381,382,402,416,418,506,617,653,797,854,884,968)){
    draw(1,5,`
      float cycle=sat(evt/(period*.39));
      float radius=(1.-pow(1.-cycle,3.6))*${chain?'2.64':'4.29'};
      pos=vec3(position.x*radius,.061,position.y*radius);
      pos.xz+=air*cycle*cycle*.083;
      life=vec4(smoothstep(.0,.054,cycle)*(1.-smoothstep(.16,.97,cycle)),cycle,origin,.0);
    `,`
      float d=length(q);
      if(d>1.)discard;
      vec3 p=vec3(q*4.71,s-age*2.17);
      float grains=field(p);
      float r=d-.74+.17*(grains-.5);
      float front=exp(-abs(r)*36.);
      float trail=exp(-abs(r+.13)*8.71)*smoothstep(.23,.71,grains);
      col=mix(shade*.75+tint*.36,temp(.47+.41*front),front*(1.-age));
      alpha=(.57*front+.46*trail)*fade*(1.-smoothstep(.84,1.,d));
    `)
  }
  // Shock debris carves long, broken trails into the expanding front.
  if(kind==='burst'&&is(49,217,221,377,381,382,402,416,418,506,617,653,797,854,884,968)){
    draw(21*Math.sqrt(density),7,`
      float cycle=sat((evt-a*.072)*(.94+.38*b));
      float u=uv.y,front=1.-exp(-cycle*6.7);
      float stretch=front*(.16+.84*u);
      float dist=stretch*(2.24+2.35*d);
      vec3 direction=normalize(vec3(cos(c*tau),.24+1.52*e,sin(c*tau)));
      pos=vec3(0.,.47,0.)+direction*dist;
      pos.y-=dist*dist*.058*cycle;
      pos.xz+=air*cycle*cycle*.17;
      pos.xz+=polar(tau*d+u*5.7+cycle)*stretch*.097*turbulence;
      vec2 sp=(mat3(modelViewMatrix)*direction).xy;
      vec2 side=vec2(-sp.y,sp.x)/max(.15,length(sp));
      offset=side*position.x*(.08+.18*f)*(.49+.52*sin(u*3.14159))*(1.14-.76*u+cycle*.38);
      life=vec4((1.-smoothstep(.24,.98,cycle))*smoothstep(.0,.07,cycle),cycle,71.*a+origin,u);
    `,`
      if(fade<.003)discard;
      vec3 p=vec3(q.x*1.17,h*12.7-age*5.3,s);
      float grit=field(p);
      float edge=.13+grit*.71-abs(q.x+.52*(grit-.5));
      float a=smoothstep(-.1,.37,edge)*smoothstep(.01,.29,h)*(1.-smoothstep(.89,1.,h));
      float temperature=(1.-age)*.67+grit*.45-.3*abs(q.x);
      float fire=smoothstep(.22,.91,h)*(1.-smoothstep(.19,.62,age));
      col=mix(vec3(.026,.022,.021)*(grit+.5),temp(temperature),fire);
      alpha=a*fade*(.51+.39*grit);
    `,{segments:13})
    if(luminous){
      draw(1,2,`
        float spread=1.-exp(-evt*5.4);
        pos=vec3(position.x*3.14*spread,.016,position.y*3.14*spread);
        life.x=(1.-smoothstep(min(1.62,.79*period),period,evt))*smoothstep(.0,.16,evt);
      `,`
        float r=length(q);
        if(r>1.)discard;
        vec3 p=vec3(q*8.15,origin);
        float crags=field(p);
        float ash=pow(max(0.,1.-r),.64);
        float heat=1.-smoothstep(.0,1.81,evt);
        float seam=pow(1.-abs(n(p*3.36)*2.-1.),13.);
        float coals=pow(crags,3.)*heat*(.41+4.54*seam);
        col=vec3(.014,.009,.006)*crags+tint*coals;
        alpha=fade*(1.-smoothstep(.37,.88,r+.47*(crags-.5)));
      `)
    }
  }

  // Project current and previous particle positions and extrude only in the
  // cross-motion direction. Heads remain round during slow motion or a turn.
  if(kind==='sparks'||kind==='burst'||dust){
    const column=sourceKind==='vortex'
    const smith=!mod&&kind==='sparks'&&is(37,209,230,289,299,311,314,316,339,344,394,523,973)
    const ambient=mod&&!column&&!blast&&!jet
    const n=kind==='burst'?570:column?815:storm?1320:dust?236:smith?692:mod?317:612
    const path=column?`
      float spin=tau*b+time*(1.9+1.6*e)+u*4.;
      float r=.36+.94*u+.51*u*u+.94*pow(c,1.3)+.58*(1.-u)*e;
      pos.xz=polar(spin)*r;
      pos.xz+=polar(spin*1.04-1.6*time)*(.13+.21*u)*turbulence;
      pos.xz+=air*u*u*(.13+.34*e);
      pos.y=.14+u*(4.88+1.26*f);
    `:jet?`
      pos=vec3(-2.87+u*6.1,1.54+u*u*1.31,0.);
      pos.yz+=polar(angle)*u*(.21+1.36*c);
      pos.xz+=air*u*u*.38;
    `:storm?`
      pos.xz=vec2(16.*(u-.5),8.*(e-.5))+air*(u-.5);
      pos.y=.17+b*b*4.73+sin(9.*u+d*9.)*.13*turbulence;
    `:blast||smith||dust?`
      float power=${dust?'1.99':smith?'3.83':'4.04'};
      float travel=(1.-exp(-u*3.79))*power;
      pos.xz=polar(angle)*travel*(.23+.82*c);
      pos.xz+=air*u*u*.22;
      pos.y=${dust?'.13':'.61'}+travel*(.32+.81*e)-power*u*u*2.08;
      ${smith?'pos.x+=.66*travel;pos.x-=1.52;pos.y+=.46;':''}
      ${is(214,215)?'pos.y+=2.66;':''}
      if(pos.y<0.)pos.y=-.17*pos.y*exp(-abs(pos.y));
    `:`
      
      pos.xz=polar(angle+.93*u)*(.29+pow(c,.85)*(.68+u*1.36));
      pos.xz+=.18*polar(u*8.34+time*2.4+angle)*turbulence;
      pos.xz+=air*(u*u)*(.26+.41*e);
      pos.y=.04+u*(3.52+1.66*f);
      ${ambient?'pos*=.88;':''}
    `
    draw(n*density,11,`
      float angle=tau*b,rate=.34+.41*d;
      ${smith?'rate=.95+.54*d;':''}
      ${jet?'rate+=.68;':''}
      float cycle=fract(a+t*rate),exposure=.018+.022*pow(f,2.);
      ${blast?'cycle=(evt-a*.19)/(1.11+.95*d);rate=1./(1.11+.95*d);':''}
      ${dust&&!storm?'cycle=(fract(t*.57)-a*.04)*1.58;rate=.9;':''}
      ${smith?'cycle=fract(t*1.29-a*.053)*(.92+.64*d);rate=1.29*(.92+.64*d);':''}
      float alive=smoothstep(.0,.072,cycle)*(1.-smoothstep(.59,1.,cycle));
      vec3 p0=vec3(.0);
      for(int k=0;k<2;k++){
        float lag=k==0?exposure:0.;
        float u=sat(cycle-lag*rate),time=t-lag;
        ${path}
        if(k==0)p0=pos;
      }
      vec2 delta=(mv(pos).xy-mv(p0).xy)/scaleOf();
      float speed=length(delta);
      vec2 along=speed>.0001?delta/speed:vec2(0.,1.);
      float size=(.008+.017*pow(d,4.))*(.67+.4*e);
      float trail=.5*speed*(.11+.89*c)*${dust?'.37':'1.'};
      pos=mix(p0,pos,.5);
      offset=along*position.x*(trail+size*1.75)+vec2(-along.y,along.x)*position.y*size*2.1;
      life=vec4(alive,cycle,trail/size,1.41*d);
      patchData.x=.54+.46*sin(angle*41.+t*7.+c*23.);
    `,`
      float lead=(abs(q.x)*(s+1.75)-s)*.76;
      float r=length(vec2(max(.0,lead),q.y*2.1));
      float taper=.64+.36*q.x;
      float pin=exp(-r*r*5.61);
      float trail=exp(-r*r*1.38);
      trail*=.84+.16*smoothstep(-.63,.88,q.x);
      float flicker=.54+.48*patchData.x;
      float intensity=flicker*taper*(.51+.57*h);
      alpha=fade*intensity*(pin+.49*trail);
      col=temp(.62+.39*(1.-age)+.12*q.x+.21*pin)*(1.02+.72*intensity);
      ${dust||physical?'col=mix(shade*.44,tint*.83,patchData.x);alpha*=1.24;':''}
    `,{textured:false,add:!dust&&!physical})
  }
  return (time,wx=0,wz=0)=>{
    uniforms.seconds.value=time
    uniforms.air.value.set(wx,wz)
  }
}
