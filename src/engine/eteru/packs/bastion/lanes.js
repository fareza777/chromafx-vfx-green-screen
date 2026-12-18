// The inner engraving lies physically behind the front skin. At oblique
// angles the near and far glyphs diverge. Neither mesh moves over time.
export function innerSkin(add,surface,round,raising,breaking){
  const inner=add(surface,`
    attribute float part;
    void main(){
      P=position;tile=uv;groupID=part;
      vec3 center=vec3(0.,2.71,0.);
      vec3 v=center+(P-center)*vec3(.972,.972,.935);
      ${round?'':'v.z-=.178;'}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,`
    float band(float p,float w){return 1.-smoothstep(w,w+fwidth(p)+.003,abs(p));}
    void main(){
      vec2 uv0=P.xy-vec2(0.,2.73);
      float r=length(uv0);
      float theta=atan(uv0.y,uv0.x+.00001);
      float dist=length(P-site);
      float front=step(0.,hit)*force*exp(-abs(dist-max(0.,hit)*5.1*reach)*3.1)*exp(-max(0.,hit)*1.6);
      float depth=.5+.5*cos(P.x*5.-clock+P.z*4.2);
      vec2 margin=min(tile,1.-tile);
      float border=${round?'margin.y':'min(margin.x,margin.y)'};
      float weave=sin(P.y*8.46+P.z*3.1+depth*2.-clock*2.);
      float lobe=sin(theta*8.+clock);
      float d=r-1.42-.35*lobe;
      float mark=band(d,.012)+band(abs(d)-.115,.005);
      float outline=band(border-.028,.003)+.66*band(border-.046,.003);
      float nodes=band(abs(sin(theta*16.+clock*2.)),.081)*exp(-abs(d)*4.7);
      float flow=.36+.64*pow(.5+.5*weave,3.);
      float damage=smoothstep(.15,.83,crack)*exp(-dist*.84);
      float fade=shine*(1.-damage);
      ${raising?'fade*=smoothstep(.0,.3,build-.64*P.y/6.);':''}
      ${breaking?'fade*=1.-smoothstep(.07,.53,fracture);':''}
      vec3 tint=mix(a,b,.42+.3*depth);
      float glass=.034+flow*.073+front*.22;
      float light=.15*outline+${round?'.047':'.19'}*mark+.33*nodes;
      gl_FragColor=vec4(tint+c*light,fade*sat(light+glass));
      #include <colorspace_fragment>
    }`,2)
  inner.name='Subsurface inlay'
}

// A short approach in local 3D. A ribbon bundles into a single penetrating
// point before t=0. Only released debris may respond to wind afterwards.
const orbit=`
  vec3 curve(float s,float lane){
    vec3 n=surfaceNormal;
    vec3 U=normalize(cross(abs(n.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.),n));
    vec3 V=cross(n,U);
    float turn=lane*2.4+s*15.-clock*3.;
    float swirl=step(.5,lane)*(.11+.043*lane)*sin(s*2.14);
    float side=mod(floor(seed),2.)<.5?-1.:1.;
    vec3 offset=U*(side*4.17*s)+V*(1.15*s+.46*sin(2.81*s))+n*3.51*s;
    offset+=swirl*(U*cos(turn)+V*sin(turn));
    return site+offset;
  }
`
export const lanceVertex=orbit+`
  attribute float instanceKey;
  varying vec4 ray;
  void main(){
    float lane=instanceKey;
    float t=1.+hit*.98;
    float f=t*(.54+.46*t);
    float along=max(.0,1.-f+(1.-uv.x)*.54);
    float flare=step(lane,.1);
    float span=mix(.029,.196,flare)*(.17+.83*uv.x);
    vec3 center=curve(along,lane);
    vec3 dir=mat3(modelViewMatrix)*(curve(along+.003,lane)-center);
    vec4 mv=modelViewMatrix*vec4(center,1.);
    mv.xy+=normalize(vec2(-dir.y,dir.x)+vec2(.0001))*span*position.y*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*mv;
    float opacity=smoothstep(-1.04,-.73,hit)*(1.-smoothstep(.0,.22,hit));
    ray=vec4(uv.x,position.y,opacity*sat(force),flare);
  }
`
export const lanceFragment=`
  varying vec4 ray;
  void main(){
    float core=exp(-abs(ray.y)*8.);
    float edge=1.-smoothstep(.21,.98,abs(ray.y));
    float brightness=ray.z*pow(ray.x,1.43);
    vec3 color=mix(c,b,.48)*(.77+.73*core)+c*core*.75;
    gl_FragColor=vec4(color,brightness*edge*(.57+ray.w*.38));
    #include <colorspace_fragment>
  }
`

// A tapered metallic core and three filigree blades follow the same curve as
// the energy trails. They are genuine longitudinal meshes, not a head sprite.
export const casingVertex=orbit+`
  attribute float layerIndex;
  varying vec3 localView;
  varying vec3 enamel;
  void main(){
    float t=1.+hit*.98;
    float f=t*(.54+.46*t);
    float along=max(.0,1.-f);
    float alpha=smoothstep(-1.04,-.73,hit)*(1.-smoothstep(.0,.089,hit));
    float size=alpha*(.54+.46*sat(force));
    float z=uv.y;
    float vane=step(.5,layerIndex);
    float tail=mix(.88,1.29,vane);
    vec3 dir=normalize(curve(along+.001,.0)-curve(along,.0)+vec3(.00001));
    vec3 U=normalize(cross(abs(dir.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.),dir));
    vec3 V=cross(dir,U);
    float phi=6.2831853*uv.x;
    float turn=layerIndex*2.094395+clock*2.7+z*2.12;
    vec3 radial=cos(turn)*U+sin(turn)*V;
    vec3 side=cross(dir,radial);
    float taper=pow(max(0.,sin(3.1415926*z)),.63);
    vec3 core=.126*(U*cos(phi)+V*sin(phi))*taper*min(1.,z*3.);
    vec3 blade=taper*(radial*(.071+.18*z+.055*cos(phi))+side*.022*sin(phi));
    vec3 p=curve(along,.0)+size*(mix(core,blade,vane)+dir*tail*z);
    localView=(modelViewMatrix*vec4(p,1.)).xyz;
    enamel=vec3(z,vane,alpha);
    gl_Position=projectionMatrix*vec4(localView,1.);
  }
`
export const casingFragment=`
  varying vec3 localView;
  varying vec3 enamel;
  void main(){
    vec3 N=normalize(cross(dFdx(localView),dFdy(localView))+vec3(.00001));
    float rim=pow(1.-sat(abs(dot(normalize(-localView),N))),2.);
    float rings=exp(-78.*abs(fract(enamel.x*5.)-.46));
    float spec=pow(abs(dot(N,normalize(-localView)+vec3(-.2,.3,.1))),12.);
    vec3 metal=mix(a,b,.19+.45*rim)+c*(.26+min(1.,spec)+rings);
    vec3 energy=mix(b,c,.52+.29*rim)*(.87+rim*.81+rings);
    gl_FragColor=vec4(mix(energy,metal,enamel.y),enamel.z*sat(force)*(gl_FrontFacing?.79:.28));
    #include <colorspace_fragment>
  }
`
