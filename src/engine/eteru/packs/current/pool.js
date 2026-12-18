import * as T from 'three'

// In addition to wavefronts emitted at the two contacts, a projected
// interference pattern follows both the wind and the advancing water.
const rays=`
  float caustics(vec2 x,float time){
    vec2 p=x*2.7;
    vec2 st=vec2(cos(time),sin(time));
    p+=sin(p.yx*1.14+st*2.7+sin(p*.81-st));
    vec2 rays=sin(p*2.11-st*2.2)+cos(p.yx*1.74+st*2.);
    float d=abs(rays.x*rays.y-.064);
    float aa=clamp(fwidth(d)*.67,.029,.49);
    return (.059/(.059+d))*(1.-smoothstep(.15,.55,aa));
  }
`

export const pool=[
  `
    varying vec2 ground;
    void main(){
      ground=position.xy*6.16;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,.074,ground.y,1.);
    }`,
  rays+`
    varying vec2 ground;
    float rings(float r,float radius,float len){
      float x=r-radius;
      float pressure=sin(17.3*x);
      float filterWidth=clamp(fwidth(x)*17.3,.0,3.8);
      float freq=mix(pow(sat(pressure),4.),.13,smoothstep(1.13,3.4,filterWidth));
      return fade(.02,len,abs(x))*(.02+freq*.43);
    }
    void main(){
      vec2 p=ground;
      float r=length(p);
      vec2 shift=dir(beat);
      float a=noiseAt(p*1.7+shift).x;
      vec2 q=p+.37*noiseAt(p*2.47+shift+a);
      float cloud=haze(q*1.38+shift);
      float w=haze(q*4.8+.51*shift);
      float wave=0.;
      if(mode==1.||mode==4.){
        float s=fract(phase*(mode==0.?8.:4.));
        float r1=length(p-vec2(-1.43,.85));
        float r2=length(p-vec2(1.93,-.7));
        wave+=rings(r1,s*3.1,1.08)*bell(s);
        s=fract(s+.39);
        wave+=rings(r2,3.45*s,.94)*bell(s);
      }else if(mode==0.){
        float turn=orbit.y*(atan(p.y,p.x)-orbit.x)-beat+1.32*r+.34*cloud;
        float trace=pow(.5+.5*cos(3.*turn),6.);
        wave=trace*stage.y*fade(3.21,5.11,r)*smoothstep(.41,2.,r);
      }
      float warp=r+.124*(w-.5);
      float imprint=stage.y*(.46+.33*cloud);
      float pull=.5+.5*cos(beat);
      float swirl=stage.y*rings(warp,3.48+pull,1.17);
      float impact=0.;
      if(surge.x>=0.){
        float stroke=surge.x;
        float echo=surge.y;
        impact=rings(warp,3.73*(1.-exp(-3.2*stroke))+stroke,1.19)*fade(.56,2.,stroke);
        if(echo>0.)impact+=rings(warp,3.7*(1.-exp(-2.85*echo))+.9*echo,1.53)*fade(.65,2.1,echo);
        impact+=.78*exp(-sq(warp-2.8)*1.5)*fade(.17,1.6,max(0.,echo))*smoothstep(.0,.11,stroke);
      }
      float area=fade(2.94,5.93,r+.87*(cloud-.5));
      float sheen=caustics(p+.24*shift+.14*noiseAt(q*3.4),beat);
      float caustic=sheen*(.082+.17*imprint+.16*impact)*area;
      float reflection=lumens*exp(-sq(p.x)*2.6-.41*sq(p.y-.52))*(.09+.27*cloud);
      float luster=(wave+swirl+impact)*(.117+.49*cloud);
      vec3 color=mix(deep,sea,.12+.18*cloud+.23*imprint);
      color+=white*(luster*.73+caustic+.041*w+reflection);
      float alpha=sat(.071+.28*cloud+.68*luster+.18*imprint+.51*impact+caustic+reflection);
      gl_FragColor=vec4(grade(color),wet*alpha*area);
      FINAL
    }`
]

// Small optional pass for earlier effects that already supply their own
// water geometry and droplets. The film stays attached to the local pool.
export function wetLens(group,r){
  if(r.mod||!['splash','ripple','fountain','wave','waterfall'].includes(r.kind)||r.lod>1)return ()=>{}
  const colors=r.colors.map(c=>new T.Color(c))
  const u={life:{value:1},clock:{value:0},gust:{value:new T.Vector2()},sea:{value:colors[1]},white:{value:colors[2]}}
  const shader=new T.ShaderMaterial({
    uniforms:u,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 ground;
      void main(){
        ground=position.xy*4.22;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ground.x,.089,ground.y,1.);
      }`,
    fragmentShader:`
      uniform vec3 sea,white;
      uniform float life,clock;
      uniform vec2 gust;
      varying vec2 ground;
      ${rays}
      void main(){
        vec2 p=ground;
        float r=length(p);
        float m=caustics(p-gust*.07,clock);
        float b=caustics(p*.71+.82+gust*.014,clock*.71+.3);
        float edge=1.-smoothstep(1.27,4.14,r+.19*sin(p.x*3.+clock));
        float weight=(m*.16+b*.07+pow(max(m,b),4.)*.073)*edge;
        gl_FragColor=vec4(mix(sea,white,.72),life*weight);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),shader)
  mesh.name='Current / caustic film'
  mesh.frustumCulled=false;mesh.renderOrder=2;group.add(mesh)
  return (time,wx=0,wz=0)=>{
    u.clock.value=time*.91
    u.gust.value.set(wx,wz)
    if(!r.loop){
      const f=time/(r.duration||3)
      u.life.value=T.MathUtils.smoothstep(f,0,.086)*(1-T.MathUtils.smoothstep(f,.69,1))
    }
  }
}
