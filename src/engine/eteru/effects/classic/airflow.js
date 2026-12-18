import * as T from 'three'

// One continuous spline family sweeps across the volume. Tangents are
// evaluated twice in the vertex shader so the filaments retain their thickness
// when the camera is edge on. Moving noise knots have no discrete spawn step.
function streamlines(g,r,u){
  const lanes=r.id===101||r.id===194||r.id===149?3:r.id===134?7:r.id===145?1:2
  const mesh=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,[150,111,76,45][r.lod],1))
  const material=new T.ShaderMaterial({
    uniforms:u,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float tm,seed,chaos,period,steady;
      uniform vec2 breeze;
      varying vec3 ribbon;
      varying float wet;
      const float tau=6.2831853;
      const float lanes=${lanes}.;
      vec3 streamline(float a,float i,float t){
        float lane=mod(i,lanes),band=floor(i/lanes);
        float b=t*1.51+lane*(tau/lanes)+seed;
        float face=.82*sin(a*7.9-b*.51)+.38*cos(a*13.8+t*1.37);
        float phi=a*${r.id===134?'2.1':'8.8'}-b+face*.41;
        float curl=sin(phi+face*.48);
        float bunch=sin(3.1415926*a);
        float rad=(.48+1.12*bunch)*(.82+.21*sin(b+1.31))+band*.046;
        float ripple=sin(19.*a+.46*band-1.6*t)*chaos;
        float x=(a-.5)*11.8+.28*cos(phi)*bunch;
        float y=${[115,194,548].includes(r.id)?'1.36':'2.45'}+rad*curl+face*.53+.17*ripple+.055*band;
        float z=rad*cos(phi)+.61*sin(a*4.3-b)+ripple*.16;
        vec2 dir=length(breeze)>.1?normalize(breeze):vec2(1.,0.);
        vec2 XZ=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2(x,z);
        return vec3(XZ.x,max(.13,y),XZ.y);
      }
      void main(){
        float i=float(gl_InstanceID),band=floor(i/lanes),n=fract(i*.618+seed);
        float time=tm*(.61+.083*length(breeze));
        float a=uv.x,p=tm/period;
        float flow=steady>.5?fract(.26*time+n*.46+seed):p*1.34-.18;
        float crest=abs(a-flow);
        if(steady>.5)crest=min(crest,1.-crest);
        float width=exp(-19.*crest*crest);
        vec3 h=streamline(a,i,time);
        vec4 v=modelViewMatrix*vec4(h,1.);
        vec2 tangent=(modelViewMatrix*vec4(streamline(a+.002,i,time)-h,0.)).xy;
        float radius=band<.5?.24+.25*width:.032+.047*n;
        v.xy+=normalize(vec2(-tangent.y,tangent.x)+vec2(.00001))*radius*position.y*2.;
        ribbon=vec3(a,position.y*2.,band);
        wet=pow(max(0.,sin(3.141593*a)),1.6)*(.25+.75*width);
        if(steady<.5)wet*=1.-smoothstep(.15,.43,crest);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 ribbon;
      varying float wet;
      uniform vec3 lo,mid,hi;
      uniform float tm;
      void main(){
        float u=ribbon.x,v=ribbon.y;
        float h=abs(v+.068*sin(u*54.-4.*tm));
        float w=max(.025,.68*fwidth(v));
        float bound=1.-smoothstep(.71,1.,abs(v));
        float powder=exp(-4.3*h*h);
        float spine=.054/max(w,.054)*(1.-smoothstep(.0,.062+w,h));
        float thread=abs(v-.32*sin(u*12.7-tm*1.3));
        float edge=.024/max(w,.024)*(1.-smoothstep(.0,.034+w,thread));
        float light=powder*.125+spine*.92+edge*.49;
        if(ribbon.z>.5)light=(powder*.14+spine*.62)/(1.+.21*ribbon.z);
        vec3 c=mix(mix(lo,mid,.71),hi,smoothstep(.03,.61,light));
        gl_FragColor=vec4(c*1.4,min(1.,bound*light*wet));
        #include <colorspace_fragment>
      }`
  })
  mesh.instanceCount=lanes*Math.max(2,Math.round((r.density??1)*8))
  const obj=new T.Mesh(mesh,material)
  obj.name='Advected streamlines';obj.frustumCulled=false;obj.renderOrder=5;g.add(obj)
}

export function airflow(g,r){
  const val=value=>({value})
  const [lo,mid,hi]=r.colors.map(c=>new T.Color(c))
  const u={tm:val(0),seed:val((r.seed%71)*.031),chaos:val(r.turbulence??1),period:val(r.duration),steady:val(+r.loop),
    lo:val(lo),mid:val(mid),hi:val(hi),breeze:val(new T.Vector2())}
  streamlines(g,r,u)
  const dust=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  dust.instanceCount=Math.max(16,Math.floor(870*(r.density??1)))
  const o=new T.Mesh(dust,new T.ShaderMaterial({
    uniforms:u,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float tm,seed,chaos,period,steady;
      uniform vec2 breeze;
      varying vec3 q;
      float rnd(float n){return fract(sin(mod(n*473.01,733.14))*9437.687);}
      void main(){
        float i=float(gl_InstanceID)+seed*31.,a=rnd(i),b=rnd(i+5.73),c=rnd(i+73.2);
        float t=tm*(.12+length(breeze)*.019);
        float u=steady>.5?fract(t*(1.+c)+a):tm/period*1.24-.24*a;
        float rad=(.11+2.01*b)*(.74+.26*sin(4.1*t+a*7.3));
        float phi=a*14.1+u*7.3-seed*2.7-t*1.91+b;
        vec2 dir=length(breeze)>.1?normalize(breeze):vec2(1.,0.);
        vec2 p=mat2(dir.x,dir.y,-dir.y,dir.x)*vec2((u-.5)*11.,rad*cos(phi));
        float y=2.38+rad*sin(phi)+.71*chaos*cos(phi*.43+b);
        vec4 v=modelViewMatrix*vec4(p.x,max(.07,y),p.y,1.);
        v.xy+=mat2(dir.x,-dir.y,dir.y,dir.x)*(position.xy*vec2(.035+.088*b,.022+.019*c));
        q=vec3(position.xy,(.25+.7*c)*smoothstep(0.,.26,u)*(1.-smoothstep(.69,1.,u)));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform vec3 mid,hi;
      varying vec3 q;
      void main(){
        float d=dot(q.xy,q.xy);
        gl_FragColor=vec4(mix(mid,hi,.57),exp(-5.3*d)*q.z);
        #include <colorspace_fragment>
      }`
  }))
  o.name='Entrained grains';o.frustumCulled=false;o.renderOrder=6;g.add(o)
  return (t,x,z)=>{u.tm.value=t;u.breeze.value.set(x,z)}
}
