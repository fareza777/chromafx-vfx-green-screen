// Artwork is resolved in one pass. Each bilinear quarter-resolution tap
// covers four source pixels, creating a 4 × 4 low-pass for both cartoons.
// Ink & Glow keeps three levels for separate inner, outer and optical emission.
export const inkDown=/* glsl */`
  uniform sampler2D image;
  uniform vec2 inv;
  uniform float threshold;
  void main(){
    vec2 k=inv*vec2(-1.,1.);
    vec3 c=.25*(texture2D(image,screenUV+inv).rgb+texture2D(image,screenUV-inv).rgb
               +texture2D(image,screenUV+k).rgb+texture2D(image,screenUV-k).rgb);
    if(threshold>0.)c*=smoothstep(.41*threshold,1.52*threshold,max(c.r,max(c.g,c.b)));
    gl_FragColor=vec4(clamp(c,0.,16.),1.);
  }`

const glints=/* glsl */`
  // The bright side of a contour receives the ink's complementary accent.
  // Limit this to actual edges, retaining the color inside solid fills.
  vec3 lacquer(vec2 p,vec3 rgb,vec3 gleam,float l,float edge,float extra,float trace){
    float black=1.-smoothstep(.0,.37,l);
    float mid=smoothstep(.04,.31,l)*(1.-smoothstep(.37,.85,l));
    float high=smoothstep(.39,.92,l);
    // The ink cast is darkest opposite the light, with warmer bounced
    // color closer to the floor. All material hues remain editable.
    vec3 blue=vec3(.029,.024,.094);
    vec3 opal=mix(vec3(.33,.86,1.),vec3(1.,.51,.27),smoothstep(.0,.92,accent.r-accent.b));
    vec3 glow=mix(opal,accent,.54);
    vec3 ink=vec3(.031,.018,.083)+.021*glow;
    float inkWeight=1.-smoothstep(.15,.64,l);
    vec3 well=rgb*mix(vec3(1.),vec3(.85,.96,1.06),inkWeight)+blue*black;
    well+=mix(vec3(.016,.006,.029),vec3(.001,.022,.03),p.y)*inkWeight;
    well+=accent*black*pow(1.-p.y,3.)*.063;
    vec3 paper=mix(well,rgb,high);
    paper+=.045*mid*vec3(.27,.58,.82);
    float tint=clamp(dot(gleam,vec3(.8,1.,.74)),0.,1.);
    float luminous=smoothstep(.23,.93,l+.29*tint);
    paper=mix(paper,glow*max(max(paper.r,paper.g),paper.b),.22*luminous*(1.-high));
    paper+=glow*(.26*extra+.13*trace)*luminous;
    float rim=trace*mid*(1.-tint*.38);
    paper+=.078*rim*mix(opal,accent,.37);
    paper+=.13*high*high*mix(glow,vec3(1.),.48);
    paper=mix(paper,ink,min(.93,edge*outline*(.82-.35*luminous)));
    return paper;
  }
  // Randomized tapered brush streaks converge on the projected contact.
  // No approach or charge generates lines until the director reports a hit.
  float streaks(vec2 uv){
    vec2 d=(uv-anchor)*vec2(inv.y/inv.x,1.);
    float r=length(d);
    float a=atan(d.y,d.x+.00001)*.15915494+.5;
    float lane=a*147.;
    float k=floor(lane);
    vec3 h=fract(k*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    vec3 pick=fract((h.xxy+h.yzz)*h.zyx);
    float drift=sin(phase*(32.+pick.x*16.)+pick.z*18.);
    float offset=.207+pick.y*.33+drift*.096;
    float u=clamp((r-offset)*3.1,0.,1.);
    float fade=smoothstep(.0,.51,u);
    float bend=abs(fract(lane)-.5+.23*(pick.x-.5)*fade);
    float width=(.027+.107*pick.z)*fade*(.85+.15*drift);
    float aa=clamp(16.*inv.y/max(.04,r),.002,.156);
    return (1.-smoothstep(width-aa,width+aa,bend))*fade*(.032+pick.z*.39);
  }
  vec3 lensLight(vec2 uv,vec3 broad){
    if(air<.001||economy>.5)return vec3(0.);
    vec2 axis=vec2(1.,.09)*inv/inv.y;
    vec3 shine=(texture2D(m2,uv+axis*.026).rgb+texture2D(m2,uv-axis*.026).rgb)*.062;
    shine+=(texture2D(m3,uv+axis*.086).rgb+texture2D(m3,uv-axis*.086).rgb)*.029;
    return air*(shine+broad*.071);
  }
`

// A separate compiled path keeps the simple cartoon resolve compact even
// on drivers that do not discard unused branches based on uniform values.
export const illustration=ink=>/* glsl */`
  uniform sampler2D image,m1,m2,m3,zScene;
  uniform vec2 inv,anchor;
  uniform vec3 planes,accent;
  uniform float resolve,lensBlur,air,exposure,glare,hot,phase,alphaMode,impact,rush,fringe;
  uniform float sat,grade,vignette,outline,bands,economy;
  float brightness(vec3 c){
    float l=max(0.,dot(c,vec3(.238,.685,.077)));
    return sqrt(l/(1.+l));
  }
  float peak(vec3 c){return max(c.r,max(c.g,c.b));}
  ${ink?glints:''}
  void main(){
    vec2 uv=screenUV;
    vec3 broad=texture2D(${ink?'m3':'m1'},uv).rgb;
    if(hot>.001){
      float glow=min(1.,peak(broad));
      vec2 p=uv*vec2(48.,21.)-phase*vec2(1.7,4.2);
      uv+=vec2(sin(p.x+sin(p.y*4.)),cos(p.y*2.+cos(p.x)))*.0029*hot*glow;
    }
    if(impact>.001){
      vec2 ray=uv-anchor;
      float ring=length(ray)-.24;
      uv-=ray*impact*.019/(1.+91.*ring*ring);
    }
    vec4 front=texture2D(image,uv);
    vec2 pixel=inv*clamp(.00114/inv.y,.94,1.55);
    vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
    vec4 a=texture2D(image,uv-dx),b=texture2D(image,uv+dx);
    vec4 c=texture2D(image,uv-dy),d=texture2D(image,uv+dy);
    vec4 nearMean=(a+b+c+d)*.25;
    vec2 slope=vec2(brightness(b.rgb)-brightness(a.rgb),brightness(d.rgb)-brightness(c.rgb));
    float grad=length(slope);
    float l=brightness(front.rgb),surround=brightness(nearMean.rgb);
    // Reassign the outer ink of isolated sparks to their light, so
    // individual subpixel emissions retain a visible penumbra in motion.
    float soft=smoothstep(.16,.33,surround-l)*(1.-smoothstep(.08,.27,l));
    float aa=resolve*max(soft*.163,smoothstep(.035,.23,grad)*(.47-.26*smoothstep(.11,.34,abs(l-surround))));
    if(lensBlur>.001&&economy<.5&&alphaMode<.5){
      float z=texture2D(zScene,uv).r;
      float distanceZ=planes.x*planes.y/max(.0001,planes.y-z*(planes.y-planes.x));
      float coc=clamp((abs(distanceZ-planes.z)-2.)/max(1.,distanceZ),0.,1.);
      aa=max(aa,min(.89,coc*lensBlur)*(1.-smoothstep(.085,.51,l)));
    }
    front=mix(front,nearMean,aa);
    vec3 light=front.rgb;
    vec3 halo=.42*broad;
    ${ink?/* glsl */`
      vec3 tight=texture2D(m1,uv).rgb;
      vec3 middle=texture2D(m2,uv).rgb;
      halo=tight*.17+middle*.14+broad*.18+lensLight(uv,broad);
      if(fringe>.001){
        // A two-color glint is attached to the lit side of an edge.
        vec2 tx=inv*vec2(2.8,-1.7)*fringe;
        vec2 offset=vec2(texture2D(image,uv+tx).r,texture2D(image,uv-tx).b);
        light.rb=mix(light.rb,offset,.72*smoothstep(.11,.45,grad));
      }
    `:''}
    halo*=glare*(1.+.62*impact);
    float alpha=1.;
    if(alphaMode>.5){
      alpha=clamp(max(front.a,max(1.-exp(-peak(halo)*1.46),peak(light)*.4)),0.,1.);
    }else{
      float falloff=smoothstep(.15,.78,length(uv-.5));
      light*=1.-.25*vignette*falloff*falloff;
    }
    light=max(vec3(0.),(light+halo)*(exposure/max(.0001,alpha)));
    // Hue-preserving shoulder for emission. Blend toward white only near
    // the brightest core, keeping the outer layers vivid after quantizing.
    float hi=peak(light);
    vec3 outColor=${ink?/* glsl */`
      mix(light*(1.14/(1.+.78*hi)),vec3(1.),smoothstep(1.75,7.,hi)*.84);
    `:/* glsl */`
      min(light,vec3(.49))+.51*(1.-exp(-max(vec3(0.),light-.49)*1.96));
    `}
    gl_FragColor=vec4(max(vec3(.0),outColor),alpha);
    #include <colorspace_fragment>
    vec3 rgb=clamp(gl_FragColor.rgb,0.,1.);
    float value=max(.0001,peak(rgb));
    float level=value*max(2.,bands);
    float knee=clamp(.39*fwidth(level),.044,.44);
    float tone=(floor(level)+smoothstep(.5-knee,.5+knee,fract(level)))/max(2.,bands);
    float darkSide=smoothstep(-.046,.113,surround-l)*(1.-soft*.94);
    ${ink?/* glsl */`
      float edge=smoothstep(.09,.35,grad+.72*max(0.,surround-l))*darkSide;
      float gleam=smoothstep(.08,.38,grad)*smoothstep(-.12,.07,l-surround);
      float rim=smoothstep(.065,.24,slope.x-.67*slope.y)*(1.-darkSide);
      if(rush>.001&&alphaMode<.5){
        float velocity=rush*smoothstep(.22,.6,length(uv-.5));
        rgb=mix(rgb,mix(accent,rgb,.36),gleam*velocity*.57);
      }
      rgb*=mix(value,tone,.51+.24*smoothstep(.27,.52,value))/value;
      rgb=lacquer(uv,rgb,broad,value,edge,gleam,rim);
      if(impact>.018&&alphaMode<.5){
        float ink=streaks(uv)*min(1.,impact*1.72);
        rgb=mix(rgb,mix(accent,vec3(1.),.66),ink);
      }
    `:/* glsl */`
      rgb*=mix(value,tone,.89)/value;
      rgb=mix(vec3(dot(rgb,vec3(.21,.72,.07))),rgb,1.22);
      float edge=smoothstep(.113,.31,grad+.45*max(0.,surround-l));
      float opacity=.81*edge*(.12+.88*darkSide);
      rgb=mix(rgb,vec3(.048,.033,.097),min(.96,opacity*outline));
    `}
    float grey=dot(rgb,vec3(.2126,.7152,.0722));
    vec3 graded=mix(vec3(grey),rgb,sat);
    gl_FragColor=vec4(clamp((graded-.44)*grade+.44,0.,1.)*alpha,alpha);
  }`
