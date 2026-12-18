import {inkDown,illustration} from './illustration.js'
import {sampleTime} from './clock.js'
import {contacts} from './events/index.js'
import {optics} from './optics.js'
import * as T from 'three'

// Light stays linear through all passes. Keep highlights above 1.0 until
// the last pass so sparks and filaments can light adjacent pixels.
export function createFilm(renderer){
  const half=renderer.extensions?.has('EXT_color_buffer_float')||false
  const target=(depthBuffer=false,useFloat=half)=>new T.WebGLRenderTarget(1,1,{
    type:useFloat?T.HalfFloatType:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer,stencilBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
  })
  const frame=target(true,half),levels=Array.from({length:4},()=>target(false,half))
  frame.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const fastFrame=target(true,false),fastLevels=[target(false,false),target(false,false)]
  const dims=new T.Vector2(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const quad=new T.Mesh(geo)
  quad.frustumCulled=false
  const u=value=>({value})
  const pass=(uniforms,fragmentShader)=>new T.ShaderMaterial({
    vertexShader:`varying vec2 screenUV;
      void main(){screenUV=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:'varying vec2 screenUV;\n'+fragmentShader,uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending
  })
  const down=pass({image:u(null),inv:u(new T.Vector2()),threshold:u(.62)},`
    uniform sampler2D image;
    uniform vec2 inv;
    uniform float threshold;
    void main(){
      vec2 uv=screenUV;
      vec3 c=texture2D(image,uv).rgb*.25;
      c+=.125*(texture2D(image,uv+inv*vec2(1.,1.)).rgb+texture2D(image,uv+inv*vec2(-1.,1.)).rgb+
               texture2D(image,uv+inv*vec2(1.,-1.)).rgb+texture2D(image,uv-inv).rgb);
      c+=.0625*(texture2D(image,uv+inv*vec2(2.,0.)).rgb+texture2D(image,uv-inv*vec2(2.,0.)).rgb+
                texture2D(image,uv+inv*vec2(0.,2.)).rgb+texture2D(image,uv-inv*vec2(0.,2.)).rgb);
      float y=max(max(c.r,c.g),c.b);
      if(threshold>0.)c*=smoothstep(threshold*.55,threshold*1.72,y);
      gl_FragColor=vec4(min(c,vec3(16.)),1.);
    }`)
  const inkReduce=pass(down.uniforms,inkDown)
  const final=pass({image:u(frame.texture),zScene:u(frame.depthTexture),
    planes:u(new T.Vector3()),resolve:u(1),air:u(0),lensBlur:u(0),m1:u(levels[0].texture),m2:u(levels[1].texture),m3:u(levels[2].texture),m4:u(levels[3].texture),
    inv:u(new T.Vector2()),exposure:u(1),glare:u(.75),hot:u(0),phase:u(0),alphaMode:u(0),mode:u(0),impact:u(0),rush:u(0),fringe:u(0),softness:u(0),facets:u(0),sat:u(1),grade:u(1),vignette:u(1),outline:u(0),bands:u(5),economy:u(0),uUseChromaBg:u(0),uChromaBg:u(new T.Vector3(0,1,0))},`
    uniform sampler2D image,m1,m2,m3,m4;
    uniform vec2 inv;
    uniform float exposure,glare,hot,phase,alphaMode,mode,impact,rush,fringe,softness,facets,sat,grade,vignette,outline,bands,economy,uUseChromaBg;
    uniform vec3 uChromaBg;
    float hash21(vec2 p){
      vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
    }
    vec3 wide(sampler2D tex,vec2 uv,float radius){
      vec2 r=inv*radius;
      return .25*(texture2D(tex,uv+r).rgb+texture2D(tex,uv-r).rgb+
                   texture2D(tex,uv+vec2(-r.x,r.y)).rgb+texture2D(tex,uv+vec2(r.x,-r.y)).rgb);
    }
    ${optics}
    vec3 film(vec3 c){
      c=max(vec3(0.),c*exposure);
      // A soft shoulder preserves the chroma of the hottest portions.
      const float knee=.49;
      vec3 color=min(vec3(knee),c)+(1.-knee)*(1.-exp(-max(vec3(0.),c-knee)/(1.-knee)));
      return max(vec3(0.),color*1.024-.0038);
    }
    void main(){
      vec2 uv=screenUV;
      if(impact>.001){
        vec2 d=uv-.5;
        float r=length(d);
        uv-=d*impact*.013*exp(-16.*abs(r-.26));
      }
      vec3 farField=economy>.5?texture2D(m4,uv).rgb:wide(m4,uv,14.);
      if(economy<.5 && hot>.001){
        float magnitude=clamp(dot(farField,vec3(1.,.5,.15)),0.,1.);
        vec2 p=uv*vec2(49.,22.)-vec2(.73,3.8)*phase;
        vec2 v=vec2(noise(p),noise(p*1.9+21.33))-.5;
        uv+=v*.006*hot*magnitude;
      }
      vec4 front=economy>.5?texture2D(image,uv):reconstruct(uv,texture2D(image,uv));
      vec3 light=front.rgb;
      if(economy<.5 && mode<.5 && fringe>.001){
        vec2 shift=(uv-.5)*inv*fringe*10.;
        light.rb=mix(light.rb,vec2(texture2D(image,uv+shift).r,texture2D(image,uv-shift).b),.73);
      }
      if(economy<.5 && mode>.5 && mode<1.5 && softness>.001){
        vec3 softLight=wide(image,uv,1.3+1.5*softness);
        light=mix(light,softLight,softness*.63);
      }
      if(economy<.5 && hot>.001){
        vec2 dx=vec2(inv.x*.94,0.),dy=vec2(0.,inv.y*.94);
        vec3 soft=(texture2D(image,uv+dx).rgb+texture2D(image,uv-dx).rgb+
                   texture2D(image,uv+dy).rgb+texture2D(image,uv-dy).rgb)*.25;
        float variance=abs(soft.r-light.r);
        light=mix(light,soft,.39*smoothstep(.02,.38,farField.r)*(1.-smoothstep(.7,1.8,variance)));
      }
      vec3 halo=economy>.5?.26*texture2D(m1,uv).rgb+.34*farField:.108*wide(m1,uv,1.45)+.11*wide(m2,uv,3.1)+.127*wide(m3,uv,6.45)+.152*farField;
      if(economy<.5){
        light=depthLens(uv,light,farField);
        halo+=scatter(uv,farField);
      }
      halo*=glare*(1.+.42*impact);
      // Preserve focus at the optical axis. Sample only the outer frame
      // during pursuit, leaving the charged core and the tip sharply defined.
      if(economy<.5 && alphaMode<.5 && rush+impact>.015){
        vec2 d=uv-.5;
        float speed=min(1.,rush+.62*impact);
        vec2 v=d*(dot(d,d)*.38+.015)*speed;
        vec3 streaks=(texture2D(image,uv-v*.28).rgb+texture2D(image,uv-v*.58).rgb+
          texture2D(image,uv-v*.82).rgb+texture2D(image,uv-v).rgb)*.25;
        light=mix(light,streaks,smoothstep(.04,.31,dot(d,d))*.61*speed);
        halo+=streaks*.046*speed;
      }
      float alpha=1.;
      if(alphaMode>.5){
        float e=max(max(halo.r,halo.g),halo.b);
        alpha=clamp(max(front.a,1.-exp(-e*1.4)),0.,1.);
        alpha=max(alpha,min(1.,.4*max(light.r,max(light.g,light.b))));
        light=film((light+halo)/max(alpha,.0001));
      }else{
        float falloff=smoothstep(.17,.79,length(uv-.5));
        light=film((light+halo)*(1.-.23*vignette*falloff*falloff));
        light+=.0023*(hash21(gl_FragCoord.xy)-.5);
      }
      gl_FragColor=vec4(max(light,vec3(0.)),alpha);
      #include <colorspace_fragment>
      if(mode>1.5||outline>.001){
        vec3 col=gl_FragColor.rgb;
        vec3 cx=texture2D(image,uv+vec2(inv.x*1.35,0.)).rgb;
        vec3 cy=texture2D(image,uv+vec2(0.,inv.y*1.35)).rgb;
        float edge=length(abs(cx-front.rgb)+abs(cy-front.rgb));
        if(mode>1.5){
          col=pow(max(vec3(.0),col),vec3(.94,1.04,1.06));
          vec3 blocks=floor(col*8.+.5)/8.;
          col=mix(col,blocks,facets);
          col+=.071*outline*smoothstep(.13,.41,edge);
        }else{
          col=mix(col,vec3(.055,.041,.08),min(1.,.51*outline)*smoothstep(.15,.83,edge));
        }
        gl_FragColor.rgb=clamp(col,0.,1.);
      }
      float grey=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
      vec3 graded=mix(vec3(grey),gl_FragColor.rgb,sat);
      vec3 finalRgb=clamp((graded-.44)*grade+.44,0.,1.);
      if(uUseChromaBg>.5){
        gl_FragColor=vec4(mix(uChromaBg,finalRgb,alpha),1.);
      }else{
        gl_FragColor.rgb=finalRgb*alpha;
      }
    }`)
  // The same layout is shared, but each look has its own compiled program.
  // Three only compiles a program on the first frame that actually needs it.
  const pen={...final.uniforms,anchor:u(new T.Vector2(.5,.5)),accent:u(new T.Color())}
  const inkPass=pass(pen,illustration(true))
  const cartoon=pass(pen,illustration(false))
  const point=new T.Vector3()
  function placeAccent(s,camera,elapsed,impact){
    const accent=pen.accent.value,anchor=pen.anchor.value
    accent.set(s.colors?.[1]??0x8ac7ff).convertLinearToSRGB()
    anchor.set(.5,.5)
    if(impact<=.001)return
    const duration=s.duration||1
    const p=(s.repeat??s.loop)?elapsed%duration/duration:Math.min(1,elapsed/duration)
    let strike
    for(const ev of contacts(s))if(ev.at<=p&&ev.point)strike=ev.point
    strike??=s.cine?.focus
    if(!strike)return
    point.fromArray(strike).multiplyScalar((s.scale??1)*(s.size??1))
    point.y+=s.height??0
    point.project(camera)
    if(point.z>=-1&&point.z<=1&&Math.abs(point.x)<1.07&&Math.abs(point.y)<1.07)
      anchor.set(.5+point.x*.5,.5+point.y*.5)
  }
  function draw(scene,camera,t,s,alpha=false,impact=0,rush=0,chromaBg=null){
    renderer.getDrawingBufferSize(dims)
    const w=dims.x,h=dims.y
    const eco=s.quality==='eco'||s.quality==='mobile'
    const activeFrame=eco?fastFrame:frame
    const activeLevels=eco?fastLevels:levels
    activeFrame.setSize(w,h)
    renderer.setRenderTarget(activeFrame)
    renderer.render(scene,camera)
    let prev=activeFrame
    const flat=s.style==='cartoon'||s.style==='toon',ink=s.style==='ink'
    const illustrated=flat||ink
    quad.material=illustrated?inkReduce:down
    const passes=flat?1:eco?2:ink?3:4
    for(let i=0;i<passes;i++){
      const level=activeLevels[i]
      const step=flat?4:eco?(i===0?4:2):2
      level.setSize(Math.max(1,Math.floor(prev.width/step)),Math.max(1,Math.floor(prev.height/step)))
      down.uniforms.image.value=prev.texture
      const spread=ink?.72:1
      down.uniforms.inv.value.set(spread/prev.width,spread/prev.height)
      down.uniforms.threshold.value=i===0?(half&&!eco?.64:.50):0
      renderer.setRenderTarget(level)
      renderer.render(quad,cam)
      prev=level
    }
    const a=final.uniforms
    a.image.value=activeFrame.texture
    a.inv.value.set(1/w,1/h);a.exposure.value=s.exposure??1;a.glare.value=s.bloom??.75
    a.economy.value=+eco
    a.planes.value.set(camera.near,camera.far,Math.max(3,Math.hypot(camera.position.x,camera.position.y-2.25,camera.position.z)))
    a.resolve.value=s.resolve??.94
    a.air.value=s.air??.65
    a.lensBlur.value=s.lensBlur??.74
    for(let i=0;i<4;i++)a['m'+(i+1)].value=activeLevels[Math.min(i,passes-1)].texture
    a.mode.value=ink?4:flat?3:({natural:1,stylized:2})[s.style]||0
    const fiery=s.element==='Fire'||s.kind==='pyre'||[412,446,86,127,181,182,203,991].includes(s.id)||s.cat===8||['burst','flame','meteor'].includes(s.kind)||s.mods?.includes('flame')
    a.hot.value=s.kind==='bastion'||s.shieldMode==='still'?0:(fiery?1:.22)*(s.heat??1)
    a.impact.value=impact
    a.rush.value=rush
    a.fringe.value=(s.fringe??0)+.33*impact
    a.softness.value=s.softness??0
    a.facets.value=s.facets??0
    a.sat.value=s.saturation??1
    a.grade.value=s.contrast??1
    a.outline.value=s.outline??(a.mode.value>1?1:0)
    a.bands.value=s.levels??5
    a.vignette.value=s.vignette??1
    a.phase.value=t;a.alphaMode.value=(alpha||chromaBg)?1:0
    if(chromaBg){
      a.uUseChromaBg.value=1
      a.uChromaBg.value.set(chromaBg[0],chromaBg[1],chromaBg[2])
    }else{
      a.uUseChromaBg.value=0
    }
    if(illustrated){
      const seconds=sampleTime(s,Math.max(0,t*(s.energy??1)*(s.rate??1)))
      a.phase.value=seconds
      placeAccent(s,camera,seconds,impact)
    }
    if(s.kind==='vault'&&s.loop){
      const seconds=t*(s.energy??1)*(s.rate??1)
      a.phase.value=Math.sin(2*Math.PI*(illustrated?sampleTime(s,seconds):seconds)/s.duration)
    }
    quad.material=flat?cartoon:ink?inkPass:final
    renderer.setRenderTarget(null)
    renderer.render(quad,cam)
  }
  function dispose(){
    for(const obj of [geo,frame,...levels,fastFrame,...fastLevels,down,inkReduce,final,cartoon,inkPass])obj.dispose()
  }
  return {draw,dispose}
}
