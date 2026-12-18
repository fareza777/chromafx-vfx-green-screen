import * as T from 'three'

export function tideCatalog(){
  return [
    ['Throat of the Ocean','Breaking crests spiral down a deep funnel as spray rises from the foam.',8,true,'03133b 0b9fd1 bffbff'],
    ['Waterspout','A narrow vortex lifts rotating streams of mist from the sea.',6,true,'041e38 168eae d2ffff'],
    ['Hot Springs','A pressure wave fans a geyser into separate jets. Droplets fall back to the surface.',3.8,false,'043455 13bad3 f5fbff'],
    ['Glacial Calving','Ice columns rise out of water and split into a cloud of falling crystals.',5.2,false,'101c4f 5298dd dcfbff'],
    ['Splash Crown','An impact lifts a crown of water that breaks into droplets and concentric waves.',3.2,false,'042456 148fc5 e7feff'],
    ['Breaking Swell','A curling wave rolls into a hollow barrel. Foam runs down its sloping face.',7,true,'001c35 03aaac dcfff1'],
    ['Tidal Sabre','A crescent blade of water cuts the air and scatters into a rain of shards.',2.6,false,'0a1956 258adc c5ffff'],
    ['Cataract','Uneven streams spill over a ledge and fall into clouds of mist.',6,true,'012b45 189cae f5ffff']
  ].map(([short,name,duration,loop,colors],variant)=>({
    id:4541+variant,cat:48,kind:'tide',short,name,colors:colors.split(' ').map(x=>'#'+x),
    mods:[],size:1,energy:1,duration,loop,variant,element:variant===3?'Ice':'Water',scaleTag:'epic',inspiration:'Ocean'
  }))
}

export function tide(group,r){
  const k=r.variant??0,mode={natural:1,stylized:2,toon:3}[r.style]||0,lod=Math.min(3,Math.max(r.lod|0,0))
  const U=value=>({value}),[deep,sea,white]=r.colors.map(c=>new T.Color(c))
  const u={deep:U(deep),sea:U(sea),white:U(white),spin:U(0),phase:U(0),life:U(1),kind:U(k),
    wind:U(new T.Vector2()),look:U(mode),chaos:U(r.turbulence??1),lod:U(lod)}
  const shared=`
    uniform vec3 deep,sea,white;
    uniform vec2 wind;
    uniform float spin,phase,life,kind,look,chaos,lod;
    const float TAU=6.28318530718;
    float sat(float x){return clamp(x,0.,1.);}
    float hash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec2 polar(float a){return vec2(cos(a),sin(a));}
    vec3 incline(vec3 p){
      p.yz=rot(.47)*p.yz;
      return p+vec3(0.,2.55,0.);
    }
    float crest(float a,float f){
      return .56*sin(a*4.+f*17.-spin*5.)+.26*sin(a*7.+f*27.-spin*8.)+.16*cos(a*14.+f*16.+spin*3.);
    }
    vec3 whirl(float a,float f){
      float trap=exp(-4.3*f);
      float wave=crest(a,f);
      float rim=smoothstep(.72,1.,f);
      float radius=(.024+4.22*f)*(1.+rim*(.061*sin(7.*a-spin*3.)+.026*sin(13.*a+spin*5.)));
      float y=-2.38*trap+.28*wave+.19*sin(6.4*f)+.46*rim*wave;
      vec2 xz=radius*polar(a);
      return incline(vec3(xz.x,y,xz.y));
    }
    // Clock at the leading lip travels from the far end of the barrel
    // towards the viewer. Keep the centre events in engine/events/water.js.
    float swellAt(float x){return fract(1.+phase-.135*(2.*x-1.));}
    float plungeAt(float x){
      float a=swellAt(x);
      return smoothstep(.49,.665,a)*(1.-smoothstep(.665,.88,a));
    }
    vec3 surface(float x,float f,float j){
      float a=TAU*x;
      float w=sin(a*5.+spin*3.+4.*f)+.47*sin(11.*a+f*7.-spin*5.);
      if(kind==0.)return whirl(a,f);
      if(kind==1.){
        float rad=.24+.84*pow(f,3.)+.91*pow(max(0.,1.-f),9.)+.113*w;
        vec2 p=rad*polar(a+f*10.-spin*4.)+.24*polar(f*7.+spin)+wind*.046*f*f;
        return vec3(p.x,.08+5.42*f,p.y);
      }
      if(kind==2.){
        float side=(j-4.)/4.;
        float force=smoothstep(.02,.31,phase)*(1.-smoothstep(.59,.95,phase));
        float y=f*(1.9-f)*force*(5.72-1.6*abs(side));
        float r=.19*(1.-.56*f)+.022*w;
        r+=.039*sin(TAU*f*3.-spin*5.+j)*sin(3.14*f);
        return vec3(side*(.3+2.41*f)*force+r*cos(a),.1+y+.08*w*f,.53*sin(3.*j)*f+r*sin(a));
      }
      if(kind==3.){
        float q=j-6.,delay=abs(q)*.017;
        float rise=smoothstep(delay,.35+delay,phase),fall=smoothstep(.46+delay,.96,phase);
        float h=rise*(3.74+1.31*cos(j*4.)-.13*abs(q));
        float width=.37*(1.-.19*f)*(1.-.72*smoothstep(.75,1.,f));
        vec3 p=vec3(width*cos(a)+f*.24*sin(j),f*h+f*.42*sin(j+a),width*sin(a));
        p.xy=rot(fall*(2.1*sin(17.*j)))*p.xy;
        p+=vec3(q*.52+fall*1.74*sin(8.*j),.12+fall*(2.6-5.8*fall),.41*cos(j)+fall*2.7*sin(j*77.));
        return p;
      }
      if(kind==4.){
        float z=smoothstep(.02,.38,phase)*(1.-smoothstep(.44,.91,phase));
        float rad=.74+2.43*phase+f*f*(.67+.21*w);
        rad-=.28*z*sin(f*3.14159);
        float teeth=pow(.5+.5*cos(a*13.+.76*sin(a*9.)),3.);
        vec2 q=rad*polar(a)+wind*.045*f*f*z;
        return vec3(q.x,.11+f*z*(1.9+1.84*teeth+.38*w),q.y);
      }
      if(kind==5.){
        float x0=2.*x-1.;
        float height=.64+.38*(1.-x0*x0)+.07*sin(8.*x0-spin*2.);
        float surge=plungeAt(x);
        float lift=.88+.12*cos(TAU*(swellAt(x)-.49));
        float angle=f*4.68+.21*sin(x0*4.+spin*2.)*f+surge*.82*smoothstep(.57,1.,f);
        height*=lift;
        float y=2.31*(1.-cos(angle))*height;
        float z=1.69*sin(angle)+.44*sin(3.*x0-spin)+.91*x0;
        float lip=smoothstep(.69,1.,f);
        y*=1.-.9*lip*surge;
        z+=.31*sin(TAU*(swellAt(x)+.09))-.69*surge*lip;
        vec2 shear=.086*wind*lip;
        return vec3(-z+shear.x,.17+y+.067*w,3.83*x0+shear.y);
      }
      if(kind==6.){
        float b=(x-.5)*4.62+(phase-.5)*2.77;
        float radius=2.33+.36*sin(x*3.14)+f*1.18*sin(x*3.14);
        vec2 q=rot(.49)*vec2(radius*sin(b),radius*cos(b));
        return vec3(q.x,1.79+.79*q.y,(phase-.48)*6.26+.26*f*w+.49*sin(b));
      }
      float side=x*2.-1.,y=5.31*(1.-f*f);
      return vec3(side*(2.21+.46*f*f)+.08*w,y+.19+.14*sin(x*12.)*(1.-f),-.82+1.41*f+.24*sin(side*14.)+.11*w);
    }
  `
  function draw(g,v,f,z,depthWrite=false,add=false){
    const material=new T.ShaderMaterial({uniforms:u,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite,
      blending:add?T.AdditiveBlending:T.NormalBlending,vertexShader:shared+v,fragmentShader:shared+f.replace('FINAL','\n#include <colorspace_fragment>\n')})
    const m=new T.Mesh(g,material);m.frustumCulled=false;m.renderOrder=z;group.add(m)
    return m
  }
  const main=k===2?9:k===3?13:1
  const grid=[164,116,76,48][lod]
  const cols=k===2?[16,12,10,8][lod]:k===3?6:grid
  const rows=k===3?4:k===2?[32,24,18,14][lod]:Math.floor(grid*.49)
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,cols,rows))
  geometry.instanceCount=main
  geometry.setAttribute('layer',new T.InstancedBufferAttribute(Float32Array.from({length:main},(_,i)=>i),1))
  draw(geometry,`
    attribute float layer;
    varying vec3 local,view,curveNormal;
    varying vec2 coord;
    void main(){
      coord=uv;
      local=surface(uv.x,uv.y,layer);
      // Exact tangent samples remove faceting without a denser triangle grid.
      curveNormal=vec3(0.);
      if(lod<2.&&kind!=3.){
        vec3 dx=surface(uv.x+.001,uv.y,layer)-local;
        vec3 dy=surface(uv.x,uv.y+.001,layer)-local;
        curveNormal=normalMatrix*normalize(cross(dx,dy)+vec3(1.e-12));
      }
      vec4 mv=modelViewMatrix*vec4(local,1.);
      view=mv.xyz;
      gl_Position=projectionMatrix*mv;
    }
  `,`
    varying vec3 local,view,curveNormal;
    varying vec2 coord;
    void main(){
      if(local.y<.02)discard;
      float x=coord.x,f=coord.y,a=x*TAU;
      vec3 n=normalize(cross(dFdx(view),dFdy(view))+vec3(.0000001));
      vec3 v=normalize(-view);
      if(lod<2.&&kind!=3.){
        vec3 curved=dot(curveNormal,v)<0.?-curveNormal:curveNormal;
        n=normalize(mix(n,curved,.85)+vec3(1.e-6));
      }
      vec2 flow;
      float breakage=.12,mask=1.,depth=.74;
      if(kind==0.){
        flow=polar(a+2.22*f-spin)*(.16+f*3.23);
        depth=smoothstep(.045,.76,f);
        breakage=.19+.36*crest(a,f)+.29*smoothstep(.71,.99,f);
        mask=1.-smoothstep(.903,1.,f);
      }else if(kind==1.){
        flow=polar(a+f*6.-spin*2.)*(.92+1.35*f);
        breakage=.28+.38*pow(f,3.)+.38*pow(1.-f,3.);
        mask=1.-smoothstep(.82,1.,f);
      }else if(kind==2.){
        flow=vec2(3.21*x,5.1*f-phase*20.);
        breakage=.27+.57*f;mask=1.-smoothstep(.77,1.,f);
      }else if(kind==3.){
        flow=vec2(local.x*1.3,local.y*.97);breakage=.23+.37*f;
      }else if(kind==4.){
        flow=vec2(11.*x,2.*f-phase*4.);
        breakage=.26+.57*pow(f,4.);mask=1.-smoothstep(.95,1.,f);
      }else if(kind==5.){
        flow=vec2(x*6.+.47*sin(spin),3.*f+.64*cos(spin)-.31*plungeAt(x));
        breakage=.1+.63*pow(f,3.)+.18*sin(14.*x+spin)+.19*plungeAt(x)*f;
        depth=.54+.41*sin(2.94*f);
        mask=smoothstep(0.,.11,x)*(1.-smoothstep(.88,1.,x));
      }else if(kind==6.){
        flow=vec2(7.*x-phase*8.,f);breakage=.16+.72*f*f;
        mask=sin(x*3.14159);
      }else{
        flow=vec2(x*8.+.15*sin(8.*x+spin),3.*f);breakage=.17+.45*f*f;
        mask=smoothstep(.0,.13,x)*(1.-smoothstep(.86,1.,x));
      }
      vec2 shift=vec2(noise2(flow*3.1),noise2(flow*2.8+3.1));
      vec2 q=flow+.24*shift+.08*vec2(sin(5.4*flow.y+spin),cos(5.9*flow.x-spin));
      float waves=noise2(q*6.)+.49*noise2(q*14.)+.25*noise2(q*29.);
      if(kind==7.){
        float stage=fract(phase*4.);
        vec2 speed=vec2(0.,2.3);
        vec2 a1=q-speed*stage,b1=a1+speed;
        float fall=mix(noise2(a1*5.)+.52*noise2(a1*14.),noise2(b1*5.)+.52*noise2(b1*14.),smoothstep(.0,1.,stage));
        waves=.48*waves+.67*fall;
      }
      if(lod<2.)waves+=.13*noise2(q*68.)+.067*noise2(q*115.);
      vec2 g=vec2(dFdx(waves),dFdy(waves));
      n=normalize(n+vec3(g*.89*chaos,0.));
      vec3 L=normalize(vec3(-.44,.68,.59));
      float fres=pow(1.-sat(dot(n,v)),2.6);
      float hot=pow(sat(dot(normalize(v+L),n)),59.);
      float env=sat(reflect(-v,n).y*.54+.5);
      float foam=smoothstep(1.34,1.84,waves+breakage);
      if(lod<2.&&look<2.){
        vec2 pores=q*15.3+shift;
        float cell=hash(floor(pores));
        vec2 delta=fract(pores)-.5+.18*vec2(cell-.5,fract(cell*17.3)-.5);
        float sdf=length(delta)-(.13+.21*cell);
        float aa=clamp(fwidth(sdf),.032,.47);
        float pore=smoothstep(-aa,aa,sdf);
        float shell=1.-smoothstep(.019,.046+aa,abs(sdf));
        foam*=mix(.32+.51*pore+.51*shell,1.,smoothstep(.21,.45,aa));
      }
      float lace=abs(waves-1.01-.18*sin(7.*q.x));
      float cells=(1.-smoothstep(.015,.084,lace))*sat(breakage*1.14);
      float brightness=depth*(.09+.42*waves+.24*env+.35*fres);
      vec3 water=mix(deep,sea,sat(brightness*.75))*(.4+depth*.75);
      if(look<2.){
        vec3 reflected=reflect(-v,n);
        vec3 ray=refract(-v,n,.7502);
        float horizon=smoothstep(-.13,.19,reflected.y+.038*sin(12.*reflected.x));
        vec3 sky=mix(deep*.24,vec3(.39,.66,.82),horizon);
        float path=(.23+.72*(1.-depth))/max(.48,-dot(n,ray));
        vec3 caustic=exp(-vec3(2.45,.97,.79)*path);
        vec2 focus=q*7.9+ray.xy*2.7;
        float glint=exp(-8.*abs(sin(focus.x)+cos(focus.y)));
        water=mix(water*(.53+.48*caustic)+caustic*white*glint*.14,sky*depth,.1+.7*fres);
      }
      water+=white*(hot*1.83+fres*.22+cells*.19)*depth;
      water=mix(water,white*(.64+.35*env+hot),sat(foam*depth));
      if(kind==4.){
        float holes=waves+.31*breakage-.48*phase*f;
        mask*=smoothstep(.33,.56,holes);
        water+=white*(1.-smoothstep(.018,.1,abs(holes-.51)))*.28;
      }
      if(kind==5.)mask*=1.-smoothstep(.959,1.,f+.068*(waves-.93));
      if(look==1.)water*=.71;
      if(look==2.)water+=sea*.29*step(.28,foam)+white*cells*.51;
      if(look==3.)water=mix(mix(deep,sea,step(.49,brightness)),white,step(.56,foam+cells));
      float alpha=sat(mask*(.68+foam*.47+fres*.26+env*.18))*life;
      if(kind==0.)alpha=mix(.99*life,alpha,smoothstep(.14,.81,f));
      if(alpha<.012)discard;
      gl_FragColor=vec4(water,alpha); FINAL
    }
  `,5,true)
  // Crests, foam tendrils and surf spray stay in two batches, even on Ultra.
  let seed=r.seed??4541
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function pool(n,x,y){
    // Use independent streams so changing the line budget preserves droplets.
    const nextSeed=Math.imul(seed^0x91319,2246822507)>>>0
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2,x,y))
    g.instanceCount=n
    g.setAttribute('props',new T.InstancedBufferAttribute(Float32Array.from({length:4*n},rng),4))
    seed=nextSeed
    return g
  }
  const filaments=pool(Math.floor([56,40,26,17][lod]*(k===0?1:.64)),[64,43,29,18][lod],1)
  draw(filaments,`
    attribute vec4 props;
    varying vec3 line;
    vec3 stream(float s){
      float a=props.x*TAU;
      float radius=props.z;
      float rise=sin(3.14159*s);
      vec3 p;
      if(kind==0.){
        float f=.12+radius*.69+.22*s;
        float b=a+spin-2.17*s;
        p=whirl(b,f);
        p.y+=.045+.32*rise*radius*props.y;
        p.xz+=.15*rise*radius*polar(b);
      }else if(kind==1.){
        float f=s*.43+.55*props.y;
        p=surface(props.x+.04*s,f,0.);
        p.xz+=polar(a+f*10.-spin*4.)*(.06+.54*radius*rise);
      }else if(kind==2.){
        p=surface(props.x,.5*s+.5*props.y,floor(radius*9.));
        p.xz+=.32*rise*polar(a);
      }else if(kind==3.||kind==4.){
        float b=a+2.7*s;
        float d=(.37+3.26*phase)*(.77+.76*props.z);
        vec2 xz=polar(b)*d;
        p=vec3(xz.x,.08+.14*rise,xz.y);
      }else if(kind==5.){
        p=surface(props.x,s*.42+.54*props.y,0.);
        p.y+=.08+.31*rise*props.y;
      }else if(kind==6.){
        p=surface(.39*props.x+s*.61,.91*radius,0.);
        p.z+=.37*s;
      }else{
        p=surface(props.x,s*.54+.46*props.y,0.);
        p.z+=.14+.26*radius;
      }
      p.xz+=.028*rise*wind*props.w;
      return p;
    }
    void main(){
      float f=uv.x;
      vec3 p=stream(f);
      vec2 d=(mat3(modelViewMatrix)*(stream(min(1.,f+.003))-stream(max(0.,f-.003)))).xy;
      d/=max(.00001,length(d));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float w=(.012+.058*props.w)*sin(f*3.14159);
      mv.xy+=vec2(-d.y,d.x)*position.y*w*length(modelViewMatrix[0].xyz);
      line=vec3(f,position.y,props.x);
      gl_Position=projectionMatrix*mv;
    }
  `,`
    varying vec3 line;
    void main(){
      float a=abs(line.y);
      float surf=.42+.52*noise2(vec2(36.*line.x+sin(spin),line.z*64.));
      float core=exp(-a*a*8.6);
      float v=sin(line.x*3.14159)*(.53*core+.47*(1.-smoothstep(.11,.97,a)))*surf;
      if(look==3.)v=step(.24,v);
      gl_FragColor=vec4(mix(sea,white,.78),life*v);FINAL
    }
  `,8,false,true)
  const density=(r.density??1)*(lookCount(mode))*(k===0?1.32:1)
  function lookCount(s){return [1570,1220,935,398][s]}
  const spray=pool(Math.max(66,Math.round(density*[1,.85,.67,.53][lod])),1,1)
  draw(spray,`
    attribute vec4 props;
    varying vec4 drops;
    vec3 location(float age){
      float a=props.x*TAU,y=props.y,z=props.z,w=props.w;
      float leap=4.*age*(1.-age);
      vec3 p;
      if(kind==0.){
        float angle=a+spin+age*.47;
        float radius=.39+.56*sqrt(z)+age*.1;
        p=whirl(angle,radius);
        p.y+=leap*(.22+1.04*w*w+.17*cos(a+spin));
        p.xz+=leap*polar(angle+.46)*(.04+.36*y);
      }else if(kind==1.){
        p=surface(props.x+.1*age,age,0.);
        p.xz+=polar(a+age*10.-spin*4.)*(.25+1.14*y*y);
      }else if(kind==2.){
        p=surface(props.x,.59+.41*z,floor(y*9.));
        p+=vec3(cos(a)*age*1.41,2.1*age-6.*age*age,sin(a)*age);
      }else if(kind==3.){
        p=surface(props.x,z,floor(y*13.));
        float e=sat((phase-.44)*2.7);
        p+=vec3(3.3*cos(a),3.7-7.5*e,2.8*sin(a))*e;
      }else if(kind==4.){
        p=surface(props.x,.81+.19*w,0.);
        p+=vec3(1.43*cos(a),3.-5.2*age,1.43*sin(a))*age;
      }else if(kind==5.){
        p=surface(props.x,.52+.37*z,0.);
        p.y+=leap*(.36+1.05*w)-1.78*age*age;
        p.x+=1.3*age;
      }else if(kind==6.){
        p=surface(props.x,.69+.38*y,0.);
        p+=vec3(1.3*cos(a),1.2-3.*age,1.5*sin(a))*age;
      }else{
        p=surface(props.x,.974+.026*z,0.);
        p+=vec3(1.76*age*cos(a),leap*(.39+1.47*w),.71+1.23*age*sin(a));
      }
      p.xz+=wind*.117*age*age+.073*chaos*vec2(sin(29.*z+spin),cos(31.*y-spin));
      return p;
    }
    void main(){
      float age=fract(hash(props.zy)+phase*(3.+floor(props.z*6.)));
      vec3 p=location(age);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 d=(mat3(modelViewMatrix)*(location(age+.003)-p)).xy;
      d/=max(.00001,length(d));
      float cloud=step(.925,props.w);
      float width=mix(.005+.023*pow(props.y,4.),.18+.48*props.x,cloud);
      if(look==3.)width*=1.61;
      mv.xy+=(d*position.x*mix(1.2+props.z*2.1,1.,cloud)+vec2(-d.y,d.x)*position.y)*width*length(modelViewMatrix[0].xyz);
      drops=vec4(position.xy,sin(age*3.14159)*smoothstep(.0,.32,p.y),cloud);
      gl_Position=projectionMatrix*mv;
    }
  `,`
    varying vec4 drops;
    void main(){
      vec2 pt=drops.xy;
      float sdf=length(pt*vec2(1.,1.-.24*pt.x))-.83;
      float aa=clamp(.65*fwidth(sdf),.021,.71);
      float a=1.-smoothstep(-aa,aa,sdf);
      vec3 c=mix(sea,white,.43+.47*smoothstep(-.31,-.02,sdf));
      if(drops.w>.5){
        float d=length(pt);
        if(d>1.)discard;
        vec2 m=pt*2.9+polar(spin);
        float vapor=noise2(m+.86*noise2(m*1.9-polar(spin*2.)));
        a=(1.-smoothstep(.14,.98,d))*(.12+.72*vapor);
        c=mix(sea,white,.67);
      }else{
        vec2 hot=pt-vec2(.21,-.19);
        c+=white*1.12*exp(-16.*dot(hot,hot));
      }
      if(look==3.)a=step(.5,a);
      gl_FragColor=vec4(c,a*drops.z*life*mix(.9,.069,drops.w));FINAL
    }
  `,9,false,true)
  if(k===1||k===2||k===4||k===5||k===7){
    const sprays=new T.PlaneGeometry(1,1)
    draw(sprays,`
      varying vec2 coord;
      void main(){
        coord=position.xy*2.;
        vec2 xz=coord*vec2(kind==7.?4.1:3.3,2.4);
        if(kind==5.)xz*=vec2(1.14,1.78);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,.092,xz.y+step(6.,kind)*.72,1.);
      }
    `,`
      varying vec2 coord;
      void main(){
        float r=length(coord);
        float shift=noise2(coord*12.+polar(spin*2.));
        float angle=atan(coord.y,coord.x+.00001);
        float v=sin(49.*r-spin*4.+.91*sin(angle*5.+spin)+2.7*shift);
        float q=pow(sat(v),5.)*(1.-smoothstep(.41,.99,r));
        float foam=.17+.86*q;
        if(kind==5.){
          float plunge=plungeAt(.5+.5*coord.y);
          float line=abs(coord.x-.37-.14*plunge+.16*(shift-.5));
          foam=.19+q*.17+exp(-line*line*16.)*(.06+.75*plunge)*shift;
        }
        if(kind==4.)foam*=.65;
        gl_FragColor=vec4(mix(sea,white,shift),foam*(1.-smoothstep(.54,.94,r))*life);FINAL
      }
    `,6,false,true)
  }
  return (time,wx=0,wz=0)=>{
    const p=r.loop?(time/r.duration)%1:T.MathUtils.clamp(time/r.duration,0,1)
    u.phase.value=p;u.spin.value=p*Math.PI*2;u.wind.value.set(wx,wz)
    u.life.value=r.loop?1:T.MathUtils.smoothstep(p,.01,.16)*(1.-T.MathUtils.smoothstep(p,.73,.99))
  }
}
