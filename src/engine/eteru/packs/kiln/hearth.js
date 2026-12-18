import * as T from 'three'
import {field,ground,sparks} from './burn.js'
import {fuel} from './fuel.js'
import {veils} from './veils.js'

// The proxy is a sheared box. The ray is transformed by the inverse shear,
// then integrated in emitter space. Bending the sampling domain *again*
// with a quadratic term makes the root stay anchored as the plume turns.
function volume(samples,detail){
  return [`
    varying vec3 entry,eye;
    uniform vec3 extent;
    uniform float lift;
    void main(){
      entry=position+vec3(0.,.5,0.);
      vec3 p=entry*extent;
      p.xz+=gust*entry.y*lift;
      eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      eye.xz-=gust*(eye.y/extent.y)*lift;
      eye/=extent;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `,`
    varying vec3 entry,eye;
    uniform vec3 extent;
    uniform float lift,plume,soot,quiet,velocity;
    void main(){
      vec3 ray=normalize(entry-eye);
      vec3 side=mix(vec3(-1.,0.,-1.),vec3(1.),step(vec3(0.),ray));
      vec3 dist=abs(side-entry)/max(vec3(.000001),abs(ray));
      float range=min(dist.x,min(dist.y,dist.z));
      // Keep the spacing fixed along each viewing direction. Scaling
      // it to the clipped chord would cause bands wherever rays hit the floor.
      float span=1./max(max(abs(ray.x),abs(ray.z))*.5,abs(ray.y));
      float ds=span/float(${samples});
      vec3 delta=ray*ds;
      float jittered=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 p=entry+(.407+.186*jittered)*delta;
      float weight=1.;
      vec3 radiance=vec3(0.);
      float t=seconds*velocity;
      float breeze=.42+.47*swirl;

      vec2 curvingWind=gust*lift/extent.xz;
      for(int i=0;i<${samples};i++,p+=delta){
        if((float(i)+.5)*ds>range)break;
        float h=p.y;
        vec2 q=p.xz+curvingWind*(h-h*h)*.69;
        vec2 noiseSpace=q;
        float width=.51-.81*h;

        float power=1.;
        if(mode==7.){
          q=spin(9.2*h-t*2.7)*q;
          q.x=abs(q.x)-.278+.12*h;
          width=.272-.18*h;
          power=1.19;
        }
        if(mode==8.){
          q.x=max(0.,abs(q.x)-.54)*1.32;
          q.y*=.69;
          width=.34-.5*h;
        }
        if(mode==9.){
          q=vec2(length(q)-(.57-.31*h+.046*cycle),0.);
          width=.14-.165*h;
          power=.77;
        }
        if(mode==10.){
          q.x=abs(q.x)-.524+.86*h;
          q.y*=.73;
          width=.194-.117*h;
          power=.61;
        }
        if(mode==11.){
          q=vec2(length(q)-(.035+phase*.774-.164*h),0.);
          width=.155-.193*h;
          power=.7;
        }
        if(length(q)>max(width,.052)+.44*power)continue;
        vec3 a=vec3(noiseSpace*3.7,h*3.81-t*1.14);
        a.xy+=vec2(jitter,.73*jitter);
        vec2 drift=flow(a*.71+vec3(t*.12,0.,0.))-.5;
        vec2 rolling=flow(a*1.45+vec3(drift*1.82,t*.28))-.5;
        float variance=1.04*power*breeze*(1.-.84*quiet)*(.49+.51*smoothstep(0.,.26,h));
        q+=drift*variance*(.26+.67*h);
        q+=rolling*variance*(.076+.16*h);
        float rad=length(q);
        vec3 b=vec3(a.xy*1.77+drift*2.37+rolling*1.12,h*3.33-t*1.73);
        vec2 sheet=flow(b)-.5;
        vec2 detail=flow(b*2.23+vec3(sheet*.91,t*.14))-.5;
        ${detail?'detail+=.41*(flow(b*4.68+vec3(rolling*2.14,-t*.47))-.5);':''}
        // Inner and outer temperature fields share the moving folds. The
        // smoke takes over as temperature drops, without a second billboard.
        float tongues=variance*(.47*sheet.x+.165*detail.x+.204*rolling.x);
        float distanceToGas=max(.038,width)-rad+variance*(.12*sheet.y+.07*detail.y);
        float sense=width-rad+tongues;
        if(mode==6.)sense+=.069*(1.-smoothstep(.0,.11,h));
        float thin=smoothstep(-.069,.074,sense);
        float hot=smoothstep(-.02,.245,sense);
        float height=sat(h/plume);
        float shallow=1.-smoothstep(.0,.137,h);
        float root=.58*shallow*sat(1.34-.72*hot+.54*sheet.y);
        float combustion=smoothstep(-.003,.016,h)*thin*(1.-smoothstep(.29,.83,height+.19*sheet.y));
        float mist=smoothstep(-.097,.153,distanceToGas)*smoothstep(.025,.35,h)
                  *(1.-smoothstep(.52,.98,h))*(.94+.77*rolling.y+.63*detail.x);
        float fold=smoothstep(.062,.36,abs(sheet.x+.61*rolling.x+.35*detail.x));
        float ridges=1.-smoothstep(.043,.26,abs(sheet.y+.23*detail.y+.24*drift.x));
        float density=combustion*(1.43+.58*fold)+1.65*soot*mist*(1.-combustion);
        float edge=max(abs(p.x),abs(p.z));
        density*=1.-smoothstep(.79,.995,edge);
        float contribution=1.-exp2(-density*ds*8.6);
        float energy=sat(.137+.81*hot-.43*h+sheet.y*.39+detail.y*.19-root+.28*fold-.16*ridges);
        vec3 base=mix(ash*.17,fire*1.13,smoothstep(.0,.54,energy));
        base=mix(base,core*1.67,smoothstep(.54,.99,energy));
        vec3 sootColor=vec3(.075,.078,.099)*(.44+2.2*ridges)+ash*.035+fire*(.09+.13*hot)*sq(1.-h);
        vec3 color=mix(sootColor,base*(.68+.46*thin)*(.84+.38*fold),sat(combustion*1.36));
        radiance+=weight*contribution*color;
        weight*=1.-contribution;
        if(weight<.019)break;
      }
      float alpha=1.-weight;
      gl_FragColor=vec4(tone(radiance/max(.002,alpha)),alpha*fade);
      FINISH
    }
  `]
}

const profiles={
  6:[3.02,6.94,3.02,2.1,1,.92],
  7:[2.68,8.35,2.68,1.59,1.18,.88],
  8:[5.31,6.32,1.86,1.61,.91,1.25],
  9:[4.19,5.67,4.19,1.21,.86,.61],
  10:[3.64,7.77,1.57,.82,1.47,.47],
  11:[5.18,4.05,5.18,1.04,1.19,1.06]
}
// Thin or short emissions need their own proportions. External presets only
// need the standard engine recipe. This also keeps pre-kiln project IDs valid.
const heritage={
  201:[1.23,5.67,1.23,1.33,1.37,.68],
  203:[2.76,6.24,2.76,1.62,1,1.2],
  204:[2.47,7.94,2.47,2.11,.94,1.72],
  205:[.68,4.69,.68,.39,.45,.09],
  207:[3.41,5.81,1.44,.63,.89,.53],
  208:[3.51,2.51,2.68,.7,.74,.57],
  222:[4.68,6.82,2.55,2.01,1.28,1.57],
  233:[3.57,6.81,1.71,.56,1.33,.53],
  421:[2.22,7.1,2.22,1.83,1.19,.47],
  422:[3.01,7.86,3.01,1.37,1.14,1.28],
  423:[2.83,7.51,2.83,1.55,1.15,.82],
  424:[2.72,7.28,2.72,2.07,.89,1.52],
  435:[2.97,5.62,1.59,1.31,1.29,.81],
  708:[3.92,5.69,3.92,1.1,.71,.46],
  784:[3.51,7.29,3.51,1.99,1.13,1.68],
  901:[2.15,5.88,2.15,1.47,1.32,1.15],
  991:[2.63,6.21,2.63,1.63,.93,.97]
}
export function hearth(group,r){
  const legacy=r.kind!=='kiln'
  const variant=legacy?({207:8,222:8,233:10,422:7,435:10,708:9,784:7}[r.id]??6):r.variant
  const {uniforms,layer,copies,lod,update,density}=field(r,variant)
  const [x,y,z,lean,speed,smoke]=(legacy&&heritage[r.id])||profiles[variant]||profiles[6]
  const candle=r.id===205
  const extent=new T.Vector3(x,y,z),power=T.MathUtils.clamp(density,.25,1.7)
  const base=layer(group,'Radiant footprint',new T.PlaneGeometry(2,2),ground,0,{two:true})
  base.scale.set(x,1,z)
  if([203,204,207,208,222,991].includes(r.id))fuel(group,layer,r,lod)
  const extra={
    extent:{value:extent},lift:{value:lean},velocity:{value:speed},
    quiet:{value:candle?1:0},plume:{value:1},soot:{value:smoke*(.91+.13*power)}
  }
  layer(group,'Advected gas',new T.BoxGeometry(2,1,2),volume([33,25,17,11][lod],lod<2),2,{uniforms:extra})
  if(variant===6&&!candle){
    const tongues=copies(7+Math.ceil(density*17),1,lod>1?12:25)
    layer(group,'Flame veils',tongues,veils,3,{uniforms:extra,two:true})
  }
  const coals=candle?null:layer(group,'Convection sparks',copies(Math.max(8,Math.floor(257*density))),sparks,4,{add:true})
  const ramp=T.MathUtils.smoothstep
  return (t,wx=0,wz=0)=>{
    const p=update(t,wx,wz)
    let scale=1,plume=1,alpha=1
    if(!legacy&&!r.loop){
      scale=.09+.91*ramp(p,0,.108)-.69*ramp(p,.76,.98)
      plume=1-.81*ramp(p,.76,.94)
      alpha=ramp(p,0,.027)*(1.-ramp(p,.9,1))
    }
    if(variant===8)plume=.89+.11*Math.cos(2*Math.PI*(p-.3))
    if(variant===10)plume=.9+.1*Math.cos(2*Math.PI*(p-.66))
    extent.y=y*scale
    extra.plume.value=plume
    extra.lift.value=lean*scale
    uniforms.fade.value=alpha
    if(coals)coals.scale.set(x/(variant===8?5.31:variant===9?4.19:variant===10?3.64:variant===11?5.18:3),extent.y/7,z/(variant===8?5.4:3))
  }
}
