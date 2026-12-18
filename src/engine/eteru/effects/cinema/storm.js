import * as T from 'three'
import {realmShader} from '../../shared/realm.js'
import {impactBodies} from '../collections/impactBodies.js'

// Lightning leaders, magic apertures, plasma spheres and coherent light.
// All paths are functions of absolute time, including the branching discharge.
export function storm(group, recipe){
  const {kind,id,seed=1,density=1,turbulence=1,colors,mod=false}=recipe
  const {sin,cos,PI,exp,sqrt,min,max,floor,pow}=Math,tau=PI*2
  const natural=recipe.style==='natural'
  const lod=recipe.lod||0,detail=lod<2&&recipe.quality!=='eco'
  const has=(...x)=>x.includes(id),sat=x=>min(1,max(0,x)),smooth=x=>sat(x)**2*(3-2*sat(x))
  const rand=(n=seed)=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const rnd=rand(seed^0x4ea2b17)
  const steps=[],uniform=value=>({value})
  const base={
    low:uniform(new T.Color(colors[0])),tint:uniform(new T.Color(colors[1])),high:uniform(new T.Color(colors[2])),
    clockS:uniform(0),castS:uniform(0),breeze:uniform(new T.Vector2()),powerS:uniform(1),disorder:uniform(turbulence),
    fieldS:uniform(null),salt:uniform(rnd()*58),softS:uniform(+natural)
  }
  function noiseTexture(){
    if(base.fieldS.value)return
    const arr=new Uint8Array(256*256)
    for(let i=0;i<arr.length;i++)arr[i]=rnd()*256
    const tex=new T.DataTexture(arr,256,256,T.RedFormat)
    tex.minFilter=tex.magFilter=T.LinearFilter
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.needsUpdate=true
    base.fieldS.value=tex
  }
  const header=`
    uniform vec3 low,tint,high;
    uniform vec2 breeze;
    uniform float clockS,castS,powerS,disorder,salt,softS;
    const float tau=6.28318530718;
    float sat(float x){return clamp(x,0.,1.);}
    mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    varying vec2 q;
    varying vec3 dataS;
  `
  const field=`
    uniform sampler2D fieldS;
    float sample2(vec2 p){
      vec2 f=fract(p);
      return texture2D(fieldS,(floor(p)+.5+f*f*(3.-2.*f))/256.).r;
    }
    float sample3(vec3 p){
      float z=fract(p.z);
      vec2 q=p.xy+floor(p.z)*vec2(37.,113.);
      return mix(sample2(q),sample2(q+vec2(37.,113.)),z*z*(3.-2.*z));
    }
    float fb(vec2 p){
      mat2 m=mat2(1.69,1.25,-1.25,1.69);
      float v=.52*sample2(p);
      p=m*p+.73;v+=.26*sample2(p);
      ${detail?`p=m*p+.47;v+=.13*sample2(p);
      p=m*p+.79;v+=.065*sample2(p);
      return v+.012;`:'return v*1.14+.052;'}
    }
    float clouds(vec3 x){
      const mat3 m=mat3(.00,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
      float s=.51*sample3(x);x=m*x*2.08;
      s+=.265*sample3(x);x=m*x*2.11;
      ${detail?'s+=.143*sample3(x);x=m*x*2.05;return s+.082*sample3(x);':'return s*1.18+.043;'}
    }
    float ridge(float x,float k){return exp(-abs(x)*k);}
  `
  const plane=`
    void main(){
      q=position.xy;dataS=vec3(0.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`
  const face=`
    void main(){
      q=position.xy;dataS=vec3(0.);
      vec4 mv=modelViewMatrix[3];
      mv.xy+=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz))*position.xy;
      gl_Position=projectionMatrix*mv;
    }`
  function mesh(parent,geo,vert,frag,{order=4,add=true,noisy=false,params={},attributes='',functions=''}={}){
    if(noisy)noiseTexture()
    const mat=new T.ShaderMaterial({
      uniforms:{...base,...params},transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
      blending:add?T.AdditiveBlending:T.NormalBlending,
      vertexShader:header+attributes+vert,
      fragmentShader:header+(noisy?field:'')+functions+`
        void main(){
          float t=clockS;
          vec3 col=tint;
          float alpha=1.;
          ${frag}
          if(alpha<.001)discard;
          gl_FragColor=vec4(max(vec3(.0),col),sat(alpha));
          #include <colorspace_fragment>
        }`
    })
    const obj=new T.Mesh(geo,mat)
    obj.frustumCulled=false;obj.renderOrder=order
    parent.add(obj)
    return obj
  }
  function assembly(parent=group){
    const g=new T.Group()
    parent.add(g)
    return g
  }
  function flare(x,y,z,scale,intensity=1,streak=.25,parent=group){
    const glint=mesh(parent,new T.PlaneGeometry(2,2),face,`
      float r=length(q);
      float width=exp(-r*r*14.);
      float point=exp(-r*22.);
      float slitAA=max(.006,.43*fwidth(q.y));
      float flareS=exp(-abs(q.y)/slitAA-abs(q.x)*4.)*min(1.,.009/slitAA);
      float halo=exp(-abs(r-.21)*57.)*(.44+.42*sin(t*4.3+r*16.));
      float corona=exp(-r*4.8);
      float v=corona*.45+point*.8+(flareS*slit+halo*.12)*(1.-softS);
      col=mix(tint,high,sat(point*3.+flareS*.4))*(.36+1.15*width+point*3.);
      alpha=v*powerS*strength*(1.-smoothstep(.76,1.,r))*(1.-.49*softS);
    `,{order:8,params:{strength:uniform(intensity),slit:uniform(streak)},functions:'uniform float strength,slit;'})
    glint.position.set(x,y,z);glint.scale.setScalar(scale)
    return glint
  }
  function contact(radius=2.6,intensity=.65){
    const spot=mesh(group,new T.PlaneGeometry(2,2),plane,`
      float r=length(q),n=fb(q*9.+salt);
      float v=exp(-4.05*r)*(.63+.84*n)*(1.-smoothstep(.68,1.,r));
      col=mix(tint,high,exp(-r*7.))*(.53+v*1.9);
      alpha=v*powerS*strength;
      ${kind==='bolt'&&!mod?`
      float cycle=fract(clockS*3.85+${(seed*.013).toFixed(6)});
      float d=r-.53*sqrt(cycle)+.046*(n-.5);
      float surge=ridge(d,101.)*(1.-cycle);
      float spokes=sin(atan(q.y,q.x+.0001)*15.+n*9.+cycle);
      float mark=exp(-abs(spokes)*19.)*ridge(d,4.1);
      alpha+=powerS*strength*(surge*.63+.32*mark);
      col+=high*(surge+.41*mark);`:''}
    `,{order:1,noisy:true,params:{strength:uniform(intensity)},functions:'uniform float strength;'})
    spot.rotation.x=-PI/2;spot.position.y=.018;spot.scale.setScalar(radius)
    return spot
  }
  // Heat specks, incoming fragment streaks and drifting charged particles.
  function motes(parent,mode,count,radius){
    const n=max(32,Math.round(count*density*(mod?.44:1)))
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
    const rand4=new Float32Array(4*n)
    for(let i=0;i<rand4.length;i++)rand4[i]=rnd()
    g.setAttribute('serial',new T.InstancedBufferAttribute(rand4,4))
    g.instanceCount=n
    const flight={
      gate:`
        float a=b*tau+clockS*(.27+c*.23)+u*u*1.74;
        float r=radius*(.37+1.53*pow(1.-u,2.)+.07*sin(8.*u+12.*c));
        vec2 o=vec2(cos(a),sin(a));
        center=vec3(o*r,(c-.5)*1.25*(1.-u)-u*.3);
        tangent=vec3(vec2(-o.y,o.x)*r*u*1.47-.95*o,0.);
        center.x+=breeze.x*.034*(1.-u);
        speed=.095+.47*d+.67*u;
      `,
      corona:`
        float a=b*tau+clockS*(.35+c*.31)+u*1.37;
        float y=c*2.-1.,rw=sqrt(max(.0,1.-y*y));
        float r=radius*(1.12+.18*d+.96*u*u);
        vec3 o=vec3(cos(a)*rw,y,sin(a)*rw);
        center=o*r;
        tangent=vec3(-o.z,.06,o.x)*2.1+o*u;
        speed=.27+.59*d;
        center.xz+=breeze*.043*u;
      `,
      pillar:`
        float a=b*tau+clockS*.43+u*1.7;
        float r=radius*(.13+.97*pow(c,2.));
        center=vec3(cos(a)*r,u*6.7,sin(a)*r);
        center.xz+=breeze*.096*u;
        tangent=vec3(-.2*r*sin(a),1.75,.2*r*cos(a));
        speed=.12+1.27*d;
      `,
      hit:`
        float a=b*tau;
        float f=1.-exp(-3.3*u);
        float r=radius*(.05+c*.96)*f;
        center=vec3(cos(a)*r,.01+4.*u*(1.-u)*(.09+1.3*d*d),sin(a)*r);
        center.xz+=breeze*.022*u;
        tangent=vec3(cos(a)*(.32+c),(.5-u)*3.,sin(a)*(.32+c));
        speed=.12+.81*c+2.6*(1.-f);
      `
    }[mode]
    mesh(parent,g,`
      attribute vec4 serial;
      uniform float radius;
      void main(){
        float b=serial.x,c=serial.y,d=serial.z;
        float u=fract(serial.w+clockS*(.21+.53*d)*${mode==='hit'?'1.95':'1.'});
        vec3 center,tangent;
        float speed;
        ${flight}
        vec4 mv=modelViewMatrix*vec4(center,1.);
        vec3 dir=mat3(modelViewMatrix)*tangent;
        vec2 x=normalize(dir.xy+vec2(.0001)),perp=vec2(-x.y,x.x);
        float s=max(.001,length(modelViewMatrix[0].xyz));
        float szR=fract(37.61*b+1.6*c+27.1*d);
        float size=(.0046+.0091*pow(szR,3.))*(1.-.19*softS);
        speed*=1.-.58*softS;
        mv.xy+=s*(position.x*x*size*(1.+speed*6.7)+position.y*perp*size);
        gl_Position=projectionMatrix*mv;
        q=position.xy;
        dataS=vec3(smoothstep(0.,.09,u)*(1.-smoothstep(.43,1.,u)),szR,d);
      }`,`
        vec2 st=q*vec2(1.,1.-.33*q.x);
        float core=exp(-dot(st,st)*8.6);
        float v=(.33*exp(-dot(q,q)*3.3)+.77*core)*(1.-smoothstep(.7,1.,length(q)));
        col=mix(tint,high,sat(.14+dataS.y+.37*v))*(.67+2.1*v);
        alpha=v*dataS.x*(.94+dataS.z)*powerS;
      `,{order:10,params:{radius:uniform(radius)}})
  }

  // Connected, adaptive-width leaders. The buffer topology is reused across
  // flashes; a deterministic event seed keeps random access and export exact.
  function leaders(mode,parent=group){
    const extra=mode==='filaments'||mode==='rim'||mod
    const radial=mode==='filaments',rim=mode==='rim',skipping=mode==='skip'
    const mainCount=rim?6:radial?5:mode==='fork'?3:1
    const major=rim||radial?(lod>1?16:32):lod>1?64:128
    const forks=Math.floor((extra?4:mode==='fork'?8:18)*(.6+density*.51)*(natural?.59:1)*(lod>1?.49:1))
    const twig=lod>1?1:extra?2:natural?3:4
    const capacity=mainCount*(major+1+forks*(33+twig*13)+12)*(detail?2:1)
    const geo=new T.BufferGeometry()
    const coords=new Float32Array(capacity*6),tangents=new Float32Array(capacity*6),props=new Float32Array(capacity*8)
    const ix=capacity>32767?new Uint32Array(capacity*6):new Uint16Array(capacity*6)
    const attrs=[['position',coords,3],['axisL',tangents,3],['strengthL',props,4]]
    for(const [name,arr,sz] of attrs)geo.setAttribute(name,new T.BufferAttribute(arr,sz).setUsage(T.DynamicDrawUsage))
    geo.setIndex(new T.BufferAttribute(ix,1).setUsage(T.DynamicDrawUsage))
    mesh(parent,geo,`
      attribute vec3 axisL;
      attribute vec4 strengthL;
      void main(){
        vec3 v=position;
        float z=salt+strengthL.w+clockS*11.;
        v.x+=disorder*.009*sin(z+v.y*6.1+v.x*3.2);
        v.z+=disorder*.014*cos(z+v.y*4.8);
        v.xz+=breeze*.022*max(v.y,0.);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        vec2 tangent=normalize((mat3(modelViewMatrix)*axisL).xy+vec2(.0001));
        vec2 norm=vec2(-tangent.y,tangent.x);
        float spread=abs(strengthL.x);
        mv.xy+=norm*length(modelViewMatrix[0].xyz)*strengthL.x;
        gl_Position=projectionMatrix*mv;
        q=vec2(sign(strengthL.x),strengthL.y);
        dataS=vec3(spread,strengthL.z,strengthL.w);
      }`,`
        float aa=clamp(.065+.49*fwidth(q.x),.1,.61);
        float x=abs(q.x);
        float phaseT=q.y*67.-clockS*11.+dataS.z;
        float flicker=sin(phaseT)*.63+.37*cos(phaseT*2.37);
        float vein=abs(q.x-(.29+.082*flicker)*sin(q.y*13.+dataS.z));
        float peel=exp(-vein/(.027+.48*aa))*max(.0,flicker)*.47;
        float fil=exp(-x*16.);
        float glow=exp(-x*4.1);
        float head=exp(-x*x/(aa*aa));
        float v=(.30*glow+1.15*head+.26*fil+peel)*(1.-smoothstep(.78,1.,x));
        float kink=.87+.13*sin(q.y*13.+t*13.4+dataS.z);
        col=(tint*.9+high*.1)*(.68+glow*1.3)+mix(high,vec3(1.),.52)*(head*3.71+fil)+tint*peel*3.;
        alpha=v*dataS.y*kink*powerS*min(1.0,.62*sqrt(.18/aa)+.36);
      `,{order:8})
    let last=-1,idx,num,rng
    const amp=.48+.68*turbulence
    const offset=()=>rng()*2.-1.
    const tree=(a,b,n,jitter)=>{
      const points=new Array(n+1);points[0]=a;points[n]=b
      for(let step=n/2;step>=1;step/=2){
        for(let i=step;i<n;i+=step*2){
          const l=points[i-step],r=points[i+step]
          points[i]=[(l[0]+r[0])*.5+offset()*jitter,(l[1]+r[1])*.5+offset()*jitter*.72,(l[2]+r[2])*.5+offset()*jitter]
        }
        jitter*=.593
      }
      return points
    }
    const emit=(source,width,weight,fade,phase)=>{
      // Interpolating cubic midpoints preserve every branch junction.
      // No extra random samples are consumed when changing arc tessellation.
      let points=source
      if(detail&&source.length>12){
        points=[source[0]]
        for(let i=1;i<source.length;i++){
          const a=source[max(0,i-2)],b=source[i-1],c=source[i],d=source[min(source.length-1,i+1)]
          const mid=[]
          for(let k=0;k<3;k++)mid[k]=(9*(b[k]+c[k])-a[k]-d[k])*.0625
          points.push(mid,c)
        }
      }
      for(let i=0;i<points.length;i++){
        const p=points[i],prev=points[max(0,i-1)],next=points[min(points.length-1,i+1)]
        const age=i/(points.length-1)
        const k=fade?1.-age*.92:1.-.24*cos(tau*age)
        const mid=points!==source&&i%2===1
        const thick=.011+(.77+.39*(mid?.5:rng()))*width*sqrt(k)*(natural?.72:1)
        const alpha=weight*k*(.75+.47*(mid?.5:rng()))
        if(i>0){
          const s=num*2-2
          ix[idx++]=s;ix[idx++]=s+1;ix[idx++]=s+2;ix[idx++]=s+2;ix[idx++]=s+1;ix[idx++]=s+3
        }
        for(let d=0;d<2;d++){
          const q=num*2+d
          for(let k=0;k<3;k++){
            coords[q*3+k]=p[k]
            tangents[q*3+k]=next[k]-prev[k]
          }
          props[q*4]=(d?1:-1)*thick
          props[q*4+1]=age;props[q*4+2]=alpha;props[q*4+3]=phase
        }
        num++
      }
    }
    function bake(frame){
      idx=0;num=0
      rng=rand((Math.imul(frame,7919)+Math.imul(seed,6907))>>>0)
      for(let i=0;i<mainCount;i++){
        rng=rand((Math.imul(frame,7919)+Math.imul(seed,6907)+Math.imul(i,2857))>>>0)
        let A=[offset()*.57,8.35,.2],B=[0,.03,0],width=.136,rough=.59
        const a=tau*(i+rng())/mainCount
        if(radial){
          const r=.86+.44*rng(),y=.83*offset()
          A=[cos(a)*r,y,sin(a)*r]
          B=[cos(a+.32)*2.16,y+offset()*.9,sin(a+.32)*2.16]
          rough=.18;width=.057
        }else if(rim){
          const u=a+.39+.64*rng()
          A=[cos(a),sin(a),.04];B=[cos(u),sin(u),.04]
          rough=.079;width=.027
        }else if(skipping){
          A=[-3.68,2.1,0];B=[3.68,2.1,0];rough=.64;width=.102
        }else if(mode==='fork'){
          A=[sin(a)*4.4,6.6,cos(a)*4.4]
          B=has(510)?[cos(a)*1.6,.01,sin(a)*1.6]:[.0,.03,0]
          width=.087
        }else if(mode==='body'){
          A=[.04,3.8,0];B=[.0,.12,0];width=.067;rough=.43
        }else if(id===526)rough=.27
        if(extra&&!rim&&!radial)width*=.56
        const main=tree(A,B,major,rough*amp)
        const phase=rng()*tau
        emit(main,width,extra?.72:1.04,radial,phase)
        for(let j=0;j<forks;j++){
          const k=1+floor(rng()*(major-1)),p=main[k]
          const h=(.46+.88*rng())*(rim?.19:radial?.42:1.68)
          const b=tau*rng()
          const target=[p[0]+h*cos(b),p[1]+h*(skipping?offset():-.28-.94*rng()),p[2]+h*sin(b)]
          if(!rim&&!radial)target[1]=max(.013,target[1])
          const child=tree(p,target,32,.182*h*amp)
          emit(child,width*(.31+.32*rng()),.37+.53*rng(),true,phase)
          for(let minor=0;minor<twig;minor++){
            const start=child[2+floor(26*rng())]
            const leaf=[start[0]+h*.42*offset(),start[1]-h*.49*rng(),start[2]+h*.28*offset()]
            if(!rim&&!radial)leaf[1]=max(.013,leaf[1])
            emit(tree(start,leaf,8,.068*h*amp),width*.27,.18+.44*rng(),true,phase)
          }
        }
      }
      for(const a of Object.values(geo.attributes)){
        a.clearUpdateRanges();a.addUpdateRange(0,num*2*a.itemSize);a.needsUpdate=true
      }
      geo.index.clearUpdateRanges();geo.index.addUpdateRange(0,idx);geo.index.needsUpdate=true
      geo.setDrawRange(0,idx)
    }
    steps.push(t=>{
      const frame=floor(t*(rim?7.1:radial?5.8:3.85)+seed*.013)
      if(last!==frame){bake(frame);last=frame}
    })
  }
  function discharge(){
    const horizontal=has(502,503,517,504,550,764,73)
    const around=has(505,543,688,965,528,524,808,530,532,359,538)
    const target=around?assembly():group
    if(around)target.position.y=2.26
    leaders(around?'filaments':horizontal?'skip':has(958,510,700)?'fork':mod||has(283,329,907)?'body':'stroke',target)
    if(!horizontal&&!around){
      contact(3.75,mod?.52:1.32)
      flare(0,.15,0,3.25,mod?.5:1.93,.74)

      if(!mod)motes(group,'hit',320,2.85)
    }else if(horizontal){
      flare(-3.61,2.1,0,2.12,1.,.55);flare(3.61,2.1,0,2.13,1.14,.55)
    }
    steps.push(t=>{
      const age=((t*3.85+seed*.013)%1+1)%1
      const k=.48+.35*exp(-age*5.)+.35*exp(-Math.abs(age-.37)*23.)+.12*cos(t*5.7)
      base.powerS.value=(mod?.72:1.04)*k
    })
  }
  // Distinct near, middle and receding flow fields. The far side moves
  // with the view direction, so a change of camera reveals a deeper tunnel.
  function aperture(){
    const horizontal=has(800,857,858),slit=has(685,763,864,892)
    const hole=has(763,793,800,864)
    const gate=assembly()
    const baseWidth=slit?.355:horizontal?2.36:1.72
    const baseHeight=horizontal?2.36:2.28
    gate.position.y=horizontal?.09:2.28
    gate.rotation.x=horizontal?-PI*.5:-.04
    if(id===685)gate.rotation.z=-.42
    mesh(gate,new T.PlaneGeometry(3.52,3.52),`
      void main(){
        q=position.xy;
        mat3 m=mat3(modelViewMatrix);
        vec3 eye=normalize(-modelViewMatrix[3].xyz);
        dataS=vec3(dot(eye,normalize(m[0])),dot(eye,normalize(m[1])),dot(eye,normalize(m[2])));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,`
      float r=length(q);
      if(r>1.75)discard;
      vec2 p=q;
      float instability=.5+.5*disorder;
      p.x+=fracture*.2*(fb(vec2(q.y*4.,t*.74))-.5);
      p-=dataS.xy*(.27*max(.0,1.-r));
      p.x-=breeze.x*.006*q.y;
      float d=length(p);

      vec2 offset=vec2(salt,-t*.54);
      vec2 root=turn(1.7*d-.42*t)*p;
      if(softS>.5){
        root=turn(.39*d-.13*t)*p;
        root-=breeze*.009*d;
        d+=.36*(fb(root*2.9+offset*.38)-.5);
      }
      float broad=fb(root*2.7+offset*.57);
      vec2 shear=turn(3.4*d-.49*t-.96*broad)*p;
      float rag=fb(shear*7.9+offset);
      float spall=fb(shear*27.+broad*5.+offset);
      float ring=d-1.+(.135*(broad-.5)+.095*(rag-.5)+.038*(spall-.5))*instability;
      vec3 hot=mix(tint,high,.4);
      float px=clamp(.54*fwidth(ring),.009,.071);
      float edge=exp(-abs(ring)/max(.0156,px))*min(1.,.018/px);
      float shine=ridge(ring,9.);
      float s=rag*.67+spall*.33;
      float lace=ridge(ring+.04*(rag-.5)+.022*(spall-.5),163.);
      float thread=ridge(ring-.22*(rag-.51)+.058*(spall-.5),104.);
      float filament=lace+.59*thread+.38*ridge(ring+.18*(broad-.44)-.32*(rag-.5),142.);
      float pulses=(.45+.94*smoothstep(.22,.74,spall))*(1.-.68*softS);
      float burning=(.15+1.85*pow(rag,3.))*shine;
      float glow=(.29+1.46*smoothstep(.29,.83,s))*ridge(ring,4.7);
      vec3 edgeLight=(tint*2.3+low*.39)*burning+tint*.36*glow;
      edgeLight+=hot*edge*pulses*1.35+high*filament*3.62*pulses;
      ${detail?`
      // Refracted inner seam. Angular transport moves the caustic separately
      // from the slower sheath and the distant image inside the aperture.
      float caustic=fb(turn(t*.51-d*1.42)*p*vec2(24.,18.)+spall*1.67);
      float crest=ring+.068+.063*(caustic-.5);
      float causticRim=exp(-abs(crest)/px)*sat(.95-2.*abs(rag-.47));
      edgeLight+=high*causticRim*(.57+spall*.64)+tint*ridge(crest,21.)*.41;
      `:''}
      vec3 vapor=(low*.63+tint*.47)*pow(sat(1.42*(s-.17)),2.)*ridge(ring,2.1);
      vec3 interior=low*.011;
      if(ring<.09&&realmCode>.5){
        vec2 view=dataS.xy/max(.33,abs(dataS.z));
        vec2 uv=q*vec2(.89,1.12)+.018*(rag-.5);
        interior=otherWorld(uv,view,t,low,tint,high);
      }else if(ring<.09){
        float dist=log(d+.065);
        vec2 warp=turn(2.42*dist-.6*t+1.12*rag)*p/(.39+d*.73);
        float fine=fb(warp*10.4+offset*.74+spall*.25);
        float fold=fb(warp*5.7+fine*.91+turn(1.18*t)*vec2(.6,.0));
        float ridges=pow(1.-abs(2.*fold-1.),8.);
        float layer=pow(.5+.5*cos(dist*24.-t*3.+rag*10.+fine*7.),2.);
        float flux=.08+.67*pow(fold,2.)+.21*layer+.16*ridges;
        float mist=fb(warp*26.-t*.31);
        float stars=smoothstep(.78,.97,sample2(warp*173.));
        interior+=(low*.6+tint*.32)*flux*flux;
        interior+=(tint*.34+high*.085)*flux*mist*layer*layer;
        interior+=high*stars*pow(mist,4.);
        interior*=smoothstep(.0,.56,d);
        interior*=1.-voidGate*.92;
        interior+=mirrorGate*mix(tint,high,fold)*(.13+.3*p.y+.4*flux);
      }
      float thickness=sat((s-.33)*3.1+1.64*glow);
      float edgeFall=smoothstep(.12,.67,ring);
      col=interior+powerS*(edgeLight+vapor*thickness+high*.073*ridge(ring+.2,6.)*s*s);
      alpha=max(1.-smoothstep(-.02,.08,ring),sat(thickness*ridge(max(.0,ring),3.7)+filament+glow))*(1.-edgeFall);
      if(softS>.5){
        float layer=fb(root*5.7+rag*1.14-vec2(.073*t,t*.41));
        float mist=pow(sat(.12+layer+spall*.33),2.);
        vec3 vaporColor=mix(low*.27,tint*1.42,mist);
        col=col*.51+vaporColor*mist*ridge(ring,3.27);
        alpha=max(.71*alpha,1.-smoothstep(-.62,.54,ring-.21*mist));
      }
    `,{order:4,noisy:true,add:false,
      params:{realmCode:uniform(recipe.realm??(hole?3:2)),realmDepth:uniform(recipe.depth??1),fracture:uniform(+slit),voidGate:uniform(+hole),mirrorGate:uniform(+(id===891))},
      functions:'uniform float fracture,voidGate,mirrorGate;'+realmShader(lod)})
    if(!horizontal&&!natural&&!has(891,793))leaders('rim',gate)
    motes(gate,'gate',slit?360:800,1)
    if(!horizontal){
      if(!natural&&lod<2)for(const a of [.12,2.62,4.83,5.67])flare(cos(a),sin(a),.038,.78,.74,.28,gate)
      flare(0,.14,.08,2.32,1.51,.64)
    }
    contact(3.5,.79)
    steps.push((t,wx,wz)=>{
      const u=(t*.284+.19)%1
      const k=has(860,865,867)?.02+.98*smooth(4.4*u)*(1.-smooth((u-.76)*4.15)):1.+.014*sin(t*2.37)
      gate.scale.set((recipe.aperture??1)*baseWidth*k,baseHeight*(slit?.49+.51*k:k),min(baseWidth,baseHeight))
      gate.rotation.y=horizontal?0:.095*sin(t*.71)
      gate.rotation.z=(id===685?-.42:0)+wx*.006
      base.powerS.value=(id===866?.82+.29*sin(t*13.4):1.)*(.92+.104*sin(t*3.73))
    })
  }
  function sphere(){
    const dark=has(765,795,965),fluid=has(605,649),stone=has(557,489),fire=has(505,515,688,543)
    const many=has(698,941,990,515)
    const r=dark?1.26:fluid?1.6:stone?1.39:has(724,243)?.55:1.12
    const center=assembly()
    center.position.y=stone?r:2.43
    const expand=dark&&id===965?2.82:1.77
    mesh(center,new T.PlaneGeometry(expand*2,expand*2),`
      void main(){
        q=position.xy;
        vec4 mv=modelViewMatrix[3];
        mv.xy+=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz))*position.xy;
        dataS=normalize(vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z));
        gl_Position=projectionMatrix*mv;
      }`,`
      float r=length(q);
      if(r>limit)discard;
      vec2 p=q;

      if(heartS>0.)p.y-=.53*sqrt(abs(p.x));
      vec2 uv=turn(t*.43)*p*vec2(1.,1.-.33*heartS);
      float z=sqrt(max(0.,1.-min(r*r,1.)));
      vec3 n=vec3(uv,z);
      vec3 angle=vec3(dataS.xy*.52,0.);
      vec3 f=n*2.17+angle+vec3(salt,t*.44,-t*.84);
      float a=clouds(f);
      float b=clouds(f*2.11+a*1.7+vec3(0.,-.63*t,.18*t));
      float warp=(a-.51)*.17+(b-.46)*.056;
      float d=length(p)-1.+warp*disorder;
      float inner=1.-smoothstep(-.042,.045,d);
      float shell=ridge(d,34.);
      float fringe=ridge(d,7.5);
      vec3 hot=mix(tint,high,.53);
      vec3 fieldColor=low*.13;
      float rim=pow(1.-z,2.);
      float tendrils=.0;
      if(d<.4){
        vec2 swirl=turn(2.*z+2.6*b+.46*t)*p;
        float wisps=fb(swirl*6.2+vec2(.0,t*.32));
        float c=fb(swirl*13.3+vec2(-1.6*t,a*3.5));
        float streak=abs(a*1.17+.28*b+.32*wisps-.85);
        float web=ridge(streak,47.)+ridge(c+.31*b-.65,52.)*.3;
        float corona=shell*(.52+.83*c)+.62*fringe*wisps;
        float stormy=sat(.49*a+.42*b+.29*wisps);
        ${detail?`
        float shellNoise=sample3(f*7.37+vec3(wisps*2.2,b*2.36,t));
        float ridged=ridge(shellNoise*.27+.73*wisps-.49,42.);
        web+=.32*ridged;
        corona+=.48*ridged*fringe;
        `:''}
        tendrils=web*fringe;
        vec3 plasma=low*.5*stormy+tint*(stormy*stormy+.21*web*web);
        plasma+=high*.16*web*web*wisps+tint*.29*wisps*wisps;
        vec3 core=high*exp(-r*4.2)*(1.1+2.35*stormy);
        fieldColor=plasma+core;
        if(fluid>.5||stone>.5){
          vec3 normalS=normalize(vec3(p,z)+vec3(a,b,c)*.23-.13);
          vec3 spec=normalize(vec3(-.43,.57,.67));
          float lens=pow(max(0.,dot(normalS,spec)),73.);
          float horizon=smoothstep(-.12,.03,normalS.y+b*.21-.1);
          float lines=ridge(b+.19*c-.62,43.);
          fieldColor=mix(low*.27,tint*.37,horizon)*(.17+.86*stormy);
          fieldColor+=high*(1.68*lens+.45*rim+.31*lines*lines);
          if(stone>.5){
            float rough=fb(p*58.+vec2(a,b)*3.);
            float facing=sat(dot(normalS,spec));
            fieldColor=mix(low,tint,sat(rough*1.3-.18))*(.13+facing*.88)*(.54+b-.53*lines);
          }
        }
        if(dark>.5)fieldColor=low*.03;
        if(eye>.5){
          float rad=length(p*vec2(2.8,.87));
          float iris=fb(vec2(atan(p.y,p.x+.0001)*29.,r*3.+t*.67));
          fieldColor=mix(vec3(.002),tint*iris+high*pow(iris,5.),smoothstep(.53,.59,rad));
        }
        float roughness=1.-.91*stone-.54*fluid;
        fieldColor*=inner;
        fieldColor+=hot*1.36*corona*roughness+high*1.47*web*fringe*roughness;
        fieldColor+=mix(tint,high,.32)*1.46*ridge(d-.1*(c-.57),88.)*roughness;
      }
      if(softS>.5&&dark<.5&&eye<.5){
        vec3 normalS=normalize(vec3(p,z)+vec3(a,b,a)*.22-.14);
        float diffuse=sat(dot(normalS,normalize(vec3(-.57,.79,.32))));
        float grain=fb(14.*uv+2.6*b+.38*t);
        vec3 body=mix(low,tint,sat(.14+grain*diffuse*1.23));
        fieldColor=mix(fieldColor,body*inner*(.29+1.6*grain),.51);
        fieldColor+=hot*pow(diffuse,42.)*.52;
      }
      col=fieldColor*powerS;
      alpha=max(inner*(1.-.39*fluid),sat(shell+fringe+tendrils));
      if(blackHole>.5){
        vec2 v=turn(-.21)*p;
        v.y+=.21*exp(-3.*abs(v.x))+.035*b;
        v.y+=.27*exp(-2.*abs(r-1.));
        float u=length(v*vec2(.62,2.83));
        float flow=fb(vec2(u*15.-t*1.3,atan(v.y,v.x+.0001)*1.75+t*.57));
        float disk=pow(flow+.13,3.)*ridge(.98-u,2.25)*smoothstep(.42,.9,r);
        disk+=ridge(v.y-.03*flow,36.)*(.34+.42*flow);
        vec3 diskC=mix(tint,high,sat(disk*.95));
        col+=diskC*disk*3.1+high*.61*pow(disk,3.);
        alpha=max(alpha,sat(disk*2.));
      }
      alpha*=1.-smoothstep(limit-.26,limit,r);
    `,{add:false,noisy:true,params:{dark:uniform(+dark),fluid:uniform(+fluid),stone:uniform(+stone),heartS:uniform(+(id===623)),eye:uniform(+(id===682)),blackHole:uniform(+(id===965)),limit:uniform(expand)},functions:'uniform float dark,fluid,stone,heartS,eye,blackHole,limit;'})
    if(!stone){
      motes(center,'corona',fire?456:335,1)
      if(!fluid&&!dark&&!natural)flare(0,.0,0,2.74,.65,.59,center)
      if(fire&&!has(505,688,543))leaders('filaments',center)
    }
    if(many){
      const orbit=assembly()
      for(let j=0;j<5;j++){
        const w=flare(0,0,0,1.42,1.5,.29,orbit)
        steps.push(t=>{
          const angle=t*1.36+tau*j/5
          const a=id===990?((t*.43+j/5)%1):1
          w.position.set(2.*cos(angle)*a,center.position.y+sin(angle*2.5+.43*t)*.92,sin(angle)*2.*a)
        })
      }
    }
    contact(2.7,.62)
    steps.push((t,wx,wz)=>{
      const age=(t*.41)%1
      const size=id===795?.16+.84*(1-smooth(age*1.18)):id===489?.51+.46*age:id===623?.95+.14*pow(max(0,sin(t*6.)),4):1.+.026*sin(2.7*t)
      center.scale.setScalar(r*size)
      center.position.y=stone?r*size:2.32+.14*sin(t*1.1)
      center.position.x=stone?(age-.5)*5.3:wx*.029
      center.position.z=wz*.028
      base.powerS.value=has(243)?.66+.27*sin(t*8.6):.96+.054*sin(t*3.46)
    })
  }
  // Cylindrical glow evaluated on a beam-aligned camera-facing section.
  // Three helices advect at different speeds through a distorted density field.
  function lances(){
    const laser=kind==='laser',ambient=!laser&&has(77,78,92,716,748,981,106)
    const light=has(984,985,986,695,835)
    const split=id===657,cols=has(954,716)?5:ambient?4:split?3:id===504?2:1
    const width=ambient?1.39:mod?.98:laser?(light?.4:has(654,719,406)?1.34:.84):light?.59:cols>1?.91:1.52
    for(let i=0;i<cols;i++){
      const ofs=i-.5*(cols-1),axis=new T.Vector3(),begin=new T.Vector3(),end=new T.Vector3()
      if(laser){
        begin.set(-3.48,2.1,0)
        end.set(3.48,2.12+ofs*1.52,.04)
        if(id===504)begin.y+=ofs*.74
        if(id===729)end.y+=1.84
        if(id===632)end.y=.21
      }else{
        begin.set(1.33*ofs,.01,cols===1?0:1.14*sin(i*.94))
        end.copy(begin);end.y=ambient?10.:8.
        if(ambient)end.x-=2.38
      }
      const root=assembly()
      const origin=begin.clone()
      axis.copy(end).sub(begin)
      const rayTint=split?[new T.Color('#ff3d38'),new T.Color('#45f897'),new T.Color('#9787ff')][i]:base.tint.value
      mesh(root,new T.PlaneGeometry(2,2,1,detail?36:14),`
        uniform vec3 startS,beamS;
        uniform float radius,bandS,runS;
        void main(){
          float f=uv.y;
          vec3 center=startS+beamS*f;
          center.xz+=breeze*.009*sin(f*tau*.5)*disorder;
          center.y+=runS*sin(f*3.14159)*.084*sin(clockS*2.7+bandS);
          vec3 direction=mat3(modelViewMatrix)*beamS;
          vec2 n=normalize(vec2(-direction.y,direction.x)+vec2(.0001));
          vec4 mv=modelViewMatrix*vec4(center,1.);
          mv.xy+=n*position.x*radius*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*mv;
          q=vec2(position.x,f);
          dataS=vec3(bandS,runS,1.);
        }`,`
          float u=q.x,h=q.y;
          float y=h*6.96;
          float tm=t*(1.4+dataS.x*.016);
          vec2 trail=vec2(u*4.6,y*.71-2.18*tm);
          float broad=fb(trail+salt+dataS.x);
          float dist=fb(2.2*trail+vec2(tm,broad*1.65));
          float fine=fb(vec2(u*42.,y*4.-tm*16.)+2.6*broad+dataS.x);
          float diff=fb(vec2(u*14.+dist*1.4,y*1.61-tm*5.2));
          float flux=.21+.54*broad+.28*fine;
          float deviation=(broad-.5)*.24*disorder;
          float x=u+deviation+.018*(fine-.5)*disorder;
          float p=tm*3.57-y*3.+dataS.x+diff*.96;
          float a=sin(p)*.17,b=sin(p*1.46+.47)*.33;
          float aa=clamp(.51*fwidth(x),.008,.12);
          float strand=ridge(x-a,53.)+ridge(x-b+.11*dist,83.)*.75+ridge(x+.47*sin(p*.85+dist),103.)*.29;
          float flareS=ridge(x,4.4)*flux;
          float hotFilament=exp(-abs(x)/max(.023,aa))*min(1.,.031/aa);
          ${detail?`
          float weft=sample2(vec2(u*71.+diff*1.43,y*9.3-12.1*tm));
          float fringe=abs(abs(x)-.27-.13*(weft-.5)-.067*dist);
          strand+=exp(-fringe/(.012+aa))*(.21+.53*weft);
          `:''}
          float edge=pow(diff+.19,5.)*ridge(x,1.88);
          float m=pow(sat(1.27*fine),6.);
          float light=ridge(x,11.52)*(.61+1.26*m);
          float bed=ridge(x,4.06)*pow(broad+.28,3.);
          float shell=bed+light+strand*.5+edge;
          col=hueS*(light*1.63+edge*1.37+strand*1.53+flareS*.98);
          col+=high*(2.88*hotFilament+strand*1.19+pow(m,2.)*bed);
          col+=low*shell*.73;
          alpha=sat((.38*bed+light+strand+edge+flareS)*powerS);
          if(softS>.5){
            float vol=pow(sat(broad+.29),2.)*ridge(x,3.21);
            float penumbra=ridge(x,6.)*sat(.28+diff);
            col=hueS*(.48+vol*1.46)+high*(.21*vol+.83*penumbra+hotFilament);
            alpha=sat(.77*vol+penumbra*.64+hotFilament*.47);
          }
          if(shade>.5){
            col=mix(col,low*.08,ridge(x,9.));
            alpha=max(alpha,ridge(x,13.));
          }
          if(ambientS>.5){
            float variation=fb(vec2((u+.031*sin(.37*t))*13.+dataS.x,h*.4+.19*t));
            float shaft=sat(.3+variation+.8*(fine-.62))*pow(sat(1.-abs(u)),1.44);
            col=hueS*mix(.78,1.4,broad)+high*variation*.66;
            alpha=shaft*.31*powerS*smoothstep(-.05,.46,h);
          }
          float ends=dataS.y>.5?smoothstep(0.,.04,h)*(1.-smoothstep(.96,1.,h)):1.-smoothstep(.76,1.,h);
          alpha*=ends*strength*(1.-smoothstep(.66,1.,abs(u)));
        `,{order:6,noisy:true,add:id!==764,
          params:{hueS:uniform(rayTint),startS:uniform(origin),beamS:uniform(axis),radius:uniform(width),bandS:uniform(i*3.8),runS:uniform(+laser),ambientS:uniform(+ambient),shade:uniform(+(id===764)),strength:uniform(mod?.25:cols>=2?.81:1.)},
          functions:'uniform vec3 hueS; uniform float ambientS,strength,shade;'})
      if(!ambient&&!mod){
        flare(...begin.toArray(),laser?1.94:2.41,1.26,.4)
        if(laser)flare(...end.toArray(),2.26,1.72,.54)
      }
    }
    if(!laser&&!mod){
      contact(3.5,ambient?.45:1.12)
      motes(group,'pillar',ambient?360:830,ambient?3.5:light?.67:1.61)
      if(!ambient&&!light)motes(group,'hit',230,1.9)
    }
    steps.push(t=>{
      base.powerS.value=(.93+.064*sin(7.*t)+.076*sin(3.6*t))*(has(409,701,870,711,982,869)?.46+.74*pow(.5+.5*sin(t*3.1),2.):1.)
    })
  }
  if(kind==='bolt')discharge()
  else if(kind==='portal')aperture()
  else if(kind==='orb'&&id===543&&!mod){
    const bodies=impactBodies(group,recipe,2)
    steps.push(t=>bodies.moons(base.castS.value,t,.48))
  }
  else if(kind==='orb')sphere()
  else lances()
  // A finite pressure front for contact spells. Cast progress is independent
  // of the natural-style slowdown applied to the internal field animation.
  const strike=has(608,729)?.31:has(515,543)?.48:id===685?.32:id===409?.25:null
  if(!mod&&!recipe.loop&&strike!==null){
    const lens=mesh(group,new T.PlaneGeometry(2,2),face,`
      float age=(castS-contactTime)*4.8;
      if(age<0.||age>=1.)discard;
      float r=length(q),a=atan(q.y,q.x+.0001);
      float n=fb(q*6.+t*.81);
      float d=r-.81*sqrt(age)+.08*(n-.51);
      float ring=ridge(d,49.)+.41*ridge(d+.073,78.);
      float rays=pow(.5+.5*cos(a*31.+n*12.7),13.)*ridge(d,6.);
      float core=exp(-r*4.6)*(1.-age)*2.1;
      float flare=exp(-abs(q.y)*58.-abs(q.x)*3.7);
      col=high*(1.75*core+.96*flare+.63*ring)+tint*(.94+.56*rays);
      alpha=(core+.61*ring+.59*rays+.44*flare)*(1.-age)*(1.-smoothstep(.79,1.,r));
    `,{order:9,noisy:true,params:{contactTime:uniform(strike)},functions:'uniform float contactTime;'})
    lens.position.set(kind==='laser'?3.48:0,id===729?3.96:kind==='laser'?2.12:id===409?.22:2.33,.24)
    lens.scale.setScalar(kind==='laser'?1.61:2.46)
    steps.push(()=>{const u=base.castS.value-strike;lens.visible=u>=0&&u<.21})
  }
  return (t,wx=0,wz=0)=>{
    base.castS.value=t/(recipe.duration||1)
    if(natural)t*=.81
    base.clockS.value=t
    base.breeze.value.set(wx,wz)
    for(let i=0;i<steps.length;i++)steps[i](t,wx,wz)
  }
}
