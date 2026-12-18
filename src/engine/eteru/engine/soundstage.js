import * as T from 'three'

// A non-reflecting grid or a dark wet basalt floor. The specular lobe
// follows the moving light without an additional reflection camera.
export function makeFloor(light){
  const grid={value:1},timer={value:0},flux={value:new T.Color()}
  const surface=new T.Mesh(new T.PlaneGeometry(136,136),new T.ShaderMaterial({
    uniforms:{grid,timer,point:{value:light.position},flux},
    vertexShader:`
      varying vec3 vWorld;
      void main(){
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:`
      varying vec3 vWorld;
      uniform float grid,timer;
      uniform vec3 point,flux;
      float rnd(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        a+=dot(a,a.yzx+31.7);
        return fract((a.x+a.y)*a.z);
      }
      float grain(vec2 p){
        vec2 f=fract(p);p=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(rnd(p),rnd(p+vec2(1.,0.)),f.x),mix(rnd(p+vec2(0.,1.)),rnd(p+1.),f.x),f.y);
      }
      vec2 seam(vec2 p){
        return abs(fract(p+.5)-.5)/max(vec2(.0001),fwidth(p));
      }
      void main(){
        vec2 p=vWorld.xz;
        float dist=length(p);
        vec3 col;
        vec3 L=point-vWorld;
        vec3 V=normalize(cameraPosition-vWorld);
        float attenuation=1./(.76+dot(L,L));
        if(grid>.5){
          vec2 spacing=seam(p);
          float lines=1.-smoothstep(.0,.91,min(spacing.x,spacing.y));
          float base=1.-smoothstep(8.,23.,dist);
          float major=1.-smoothstep(.0,1.19,min(abs(p.x),abs(p.y))/max(.001,fwidth(p.y)));
          col=vec3(.011,.022,.028)+base*vec3(.052,.085,.098)*(lines*.62+major*.41);
          col+=.009*flux*attenuation;
        }else{
          vec2 domain=mat2(.85,.53,-.53,.85)*p;
          vec2 tiles=seam(.81*domain);
          float gap=min(tiles.x,tiles.y);
          float tile=rnd(floor(.81*domain));
          float pores=grain(domain*29.);
          float m=grain(domain*1.1)*.49+.27*grain(domain*3.1)+.14*grain(domain*9.2)+.10*pores;
          vec3 n=normalize(vec3(.33*dFdx(m),1.,.51*dFdy(m)));
          vec3 halfVector=normalize(V+normalize(L));
          float spec=pow(max(0.,dot(n,halfVector)),mix(18.,148.,m));
          float fresnel=.14+.86*pow(1.-clamp(dot(n,V),0.,1.),4.);
          float metal=.24+.57*m+tile*.13;
          float wet=(1.-smoothstep(.13,.73,m))*(.21+pores);
          float falloff=1.-smoothstep(1.,11.,dist);
          vec3 haze=vec3(.0051,.0074,.0112);
          col=vec3(.017,.024,.031)*metal;
          col+=vec3(.024,.033,.039)*wet*(.21+fresnel);
          col+=flux*attenuation*(.033*metal+.27*spec*(wet+.32)*fresnel);
          col*=.47+.53*smoothstep(0.,.98,gap);
          col+=.003*exp(-abs(gap-1.6)*2.);
          float smoke=grain(domain*.34+vec2(-.076,.042)*timer)+.56*grain(domain*.92+.067*timer);
          col+=vec3(.013,.018,.022)*smoothstep(.52,1.32,smoke);
          col=mix(haze,col,falloff);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  surface.rotation.x=-Math.PI*.5
  surface.position.y=-.018
  surface.name='Studio floor'
  surface.userData.update=(m,t)=>{
    grid.value=+(m==='studio')
    timer.value=t;flux.value.copy(light.color).multiplyScalar(light.intensity)
  }
  return surface
}
