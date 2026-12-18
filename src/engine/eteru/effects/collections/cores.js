// The pressure pulse, lagoon and stellar tracks have a physical body between
// the orbiting paths. Use a single ray/sphere intersection, then evaluate
// density along the interior chord rather than stacking camera-facing rings.
export function coreField(batch,move,detail,eco){
  const water=move===3,pulse=move===12,dark=move===20
  const steps=eco?4:detail>.8?10:detail>.55?7:4
  const law=water?`
    float rad=1.09+.064*sin(2.4*t);
    vec3 centre=vec3(0.,2.52+.09*sin(t*1.6),.0);
    vec3 radii=vec3(rad,1.23+.09*cos(t*2.7),rad);
  `:pulse?`
    float r=2.64*smoothstep(.0,.58,phase)+.13;
    vec3 centre=vec3(0.,2.28,0.);
    vec3 radii=vec3(1.,.82,.79)*r;
  `:dark?`
    vec3 centre=vec3(.0,2.38,.49);
    vec3 radii=vec3(1.13+.091*sin(t*2.3));
  `:`
    vec3 centre=vec3(.0,2.46,.0);
    vec3 radii=vec3(.76+.17*sin(t*1.47));
  `
  // The paths and the interior share the same local ray geometry.
  const geometry=`
    ${law}
    centre=bent(centre);
    radii*=vec3(reach,heightScale,min(reach,1.07));
  `
  batch(water?'wave core':pulse?'compression front':dark?'void lens':'star heart',5,1,1,1,`
    ${geometry}
    vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
    vec3 facing=normalize(eye-centre+vec3(.00001));
    vec3 right=normalize(cross(abs(facing.y)<.98?vec3(0.,1.,0.):vec3(1.,0.,0.),facing));
    float sizeMax=max(max(radii.x,radii.y),radii.z);
    float perspective=min(1.43,1.06+.81*pow(sizeMax/max(length(eye-centre),.02),2.));
    p=centre+(right*q.x+cross(facing,right)*q.y)*perspective*sizeMax;
    rayStart=(eye-centre)/radii;
    rayEnd=(p-eye)/radii;
  `,`
    vec3 rd=normalize(rayEnd);
    vec3 closest=rayStart-dot(rayStart,rd)*rd;
    float radius=length(closest);
    float aa=clamp(.84*fwidth(radius),.002,.066);
    if(radius>1.08+aa)discard;
    vec3 lightDir=normalize(vec3(-.48,.76,.53));
    vec3 field=closest*3.68+vec3(.0,t*.53,.21*t);
    float cells=billow(atlas,field+randSeed);
    float rip=slab(atlas,field*3.67+.88*cells);
    float sd=radius-1.+${water?'.11*(cells-.5)+.028*(rip-.5)':pulse?'.044*(cells-.5)':'.017*(cells-.5)'};
    float edgeLight=exp(-abs(sd)/(.016+aa))*(.023/(.023+aa));
    float cover=1.-smoothstep(-aa-.012,aa+.012,sd);
    float z=sqrt(max(.0,-sd*(2.+sd)));
    vec3 p=closest-rd*z;
    vec3 n=normalize(p+.00001+.059*vec3(cells-.5,rip-.5,.0));
    vec3 domain=p*vec3(3.54,4.87,3.54)+vec3(randSeed,t*.39,-.19*t);
    ${water?`
      float h=billow(atlas,domain+cells*.83);
      float vein=billow(atlas,domain*2.26+vec3(h*.66,0.,.39*t));
      vec3 normal=normalize(n+vec3(h-.5,vein-.5,rip-.5)*.51);
      float fr=pow(1.-sat(dot(-rd,normal)),3.16);
      vec3 reflection=reflect(rd,normal);
      float sky=smoothstep(-.16,.41,reflection.y);
      float glint=pow(sat(dot(reflection,lightDir)),93.);
      vec3 bend=refract(rd,normal,.76);
      float mist=.0;
      float caustics=.0;
      for(int i=0;i<${steps};i++){
        float f=(float(i)+.5)/float(${steps});
        vec3 drop=p+bend*(2.*z*f);
        vec3 fluid=vec3(drop.x+drop.y*.5,drop.y,drop.z)*vec3(3.8,6.12,3.8);
        float swarm=slab(atlas,fluid+vec3(.23*t,-.73*t,.0)+randSeed);
        float ridge=slab(atlas,fluid*1.34+.63*swarm+1.6*vec3(.24*t,.0,-.17*t));
        mist+=max(.0,swarm*.61+.39*ridge-.38);
        caustics+=exp(-abs(swarm+ridge*.56-.83)*38.)*(.24+.92*f);
      }
      vec3 tint=mix(deep*.46,mid*.83,sat(1.-z*1.1+mist*${(1.6/steps).toFixed(4)}));
      col=tint+hot*(caustics*${(1.36/steps).toFixed(4)}+.13*h);
      col+=hot*(.5*sky*fr+glint*3.4+.84*edgeLight+pow(fr,.66)*.42);
      col+=hot*(.69*exp(-abs(vein-.54)*46.)*pow(1.-sat(z),.48));
      float boundary=exp(-abs(sd+.036+.01*vein)*36.);
      col+=hot*(1.84*boundary+.33*fr+.71*edgeLight);
      alpha=cover*(.89+.12*fr)+.52*edgeLight;
    `:pulse?`
      float offset=radius+.08*(cells-.5);
      float echo=exp(-abs(offset-.893)*74.)+.47*exp(-abs(offset-.78)*94.);
      float trail=slab(atlas,closest*10.+2.71*cells+vec3(.0,-t*.58,.0));
      float breath=pow(abs(dot(lightDir,n)),2.);
      float mist=pow(1.-sat(z),1.25)*(.4+.56*trail);
      col=mid*(.44+breath*.86)+hot*(edgeLight*1.93+echo*.65+.91*mist);
      col+=hot*(2.22*edgeLight+.88*echo*smoothstep(.41,.72,cells));
      alpha=cover*(.061+mist*.64+.61*echo*trail)+edgeLight*.94;
      alpha*=1.-smoothstep(.59,.87,phase);
    `:`
      vec2 halo=vec2(length(closest),atan(closest.y,closest.x+.00001));
      float windings=cos(halo.x*36.+6.*cells-t*1.72+sin(halo.y*3.-t)*2.);
      float plasma=billow(atlas,domain*1.8+vec3(.0,t*.61,.37*t)+cells*2.);
      float jet=pow(.5+.5*windings,4.)*smoothstep(.24,.91,plasma);
      float rim=exp(-abs(halo.x-.782)*11.)*(.27+1.44*jet);
      ${dark?`
        float horizon=smoothstep(.612,.661,halo.x+.029*(rip-.5));
        col=mix(deep*.015,mid*(.18+jet*2.)+hot*rim*.76,horizon);
        col+=hot*(1.71*exp(-abs(halo.x-.638)*96.)+.54*edgeLight);
        float tilted=closest.y-.31*closest.x;
        float ray=exp(-abs(tilted)*52.)*smoothstep(.56,.71,halo.x);
        col+=mix(mid,hot,.46)*ray*1.72;
        alpha=cover*(1.-smoothstep(.88,1.04,halo.x));
      `:`
        float brightness=pow(sat(.47*cells+.82*plasma+.25*rip),3.7);
        col=mid*(.36+1.78*brightness)+hot*(brightness*1.74+rim+.69*edgeLight);
        alpha=cover*(.78+.22*z);
      `}
    `}
  `)
  return geometry
}
