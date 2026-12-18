// Reconstruct distance from the opaque pass. Transparent emission remains on
// the focus plane using the luminance guard. Pure-alpha captures have no sky.
export const optics=/* glsl */`
  uniform float resolve,lensBlur,air;
  uniform vec3 planes;
  uniform sampler2D zScene;
  float luma(vec3 x){
    // Compress HDR only for the edge metric. Keep light energy linear.
    float p=max(0.,dot(x,vec3(.25,.62,.13)));
    return sqrt(p/(1.+p));
  }
  vec4 reconstruct(vec2 uv,vec4 center){
    if(economy>.5||resolve<.001)return center;
    vec2 dx=vec2(inv.x,0.),dy=vec2(0.,inv.y);
    vec4 n=texture2D(image,uv+dy),s=texture2D(image,uv-dy);
    vec4 e=texture2D(image,uv+dx),w=texture2D(image,uv-dx);
    float a=luma(n.rgb),b=luma(s.rgb),c=luma(e.rgb),d=luma(w.rgb),m=luma(center.rgb);
    float low=min(m,min(min(a,b),min(c,d))),high=max(m,max(max(a,b),max(c,d)));
    float edge=smoothstep(.024,.135,high-low);
    vec4 blur=(n+s+e+w)*.25;
    // Follow the local tangent across high-contrast diagonals. Limit the
    // kernel at ridges, where a full one-pixel blend would erase filaments.
    vec2 axis=vec2(b-a,c-d);
    vec2 t=inv*axis/(.022+max(abs(axis.x),abs(axis.y)));
    vec4 along=.5*(texture2D(image,uv-.67*t)+texture2D(image,uv+.67*t));
    float peak=abs(.25*(a+b+c+d)-m)/max(.001,high-low);
    float thin=smoothstep(.41,.89,peak);
    vec4 aa=mix(along,blur,.31+.45*thin);
    return mix(center,aa,edge*resolve*(.72-.33*thin));
  }
  vec3 depthLens(vec2 uv,vec3 c,vec3 cloud){
    if(economy>.5||alphaMode>.5||lensBlur<.001)return c;
    float z=texture2D(zScene,uv).r;
    float dist=planes.x*planes.y/max(.0001,planes.y-z*(planes.y-planes.x));
    float coc=clamp((abs(dist-planes.z)-2.36)/max(1.,dist),0.,1.);
    float radius=min(3.,.0029/inv.y)*coc*lensBlur;
    float distant=smoothstep(.5,11.,dist-planes.z);
    float hold=(1.-smoothstep(.085,.51,luma(c)))*(1.-smoothstep(.05,.4,luma(cloud)));
    vec2 axis=inv*radius;
    vec3 outOfFocus=.25*(texture2D(image,uv+axis*vec2(.82,.43)).rgb+
      texture2D(image,uv-axis*vec2(.82,.43)).rgb+
      texture2D(image,uv+axis*vec2(-.43,.82)).rgb+
      texture2D(image,uv-axis*vec2(-.43,.82)).rgb);
    c=mix(c,outOfFocus,hold*min(.86,coc*1.63)*min(1.,lensBlur*1.86));
    // Retain a tinted black point behind bright objects, so the sky and
    // the near relief remain separated in a night shot.
    float density=hold*distant*min(lensBlur,1.)*.39;
    return mix(c,c*.48+vec3(.0018,.0032,.0052),density);
  }
  vec3 scatter(vec2 uv,vec3 bright){
    if(air<.001||economy>.5||mode>1.5)return vec3(0.);
    // The blurred light pyramid is a low-resolution integral of sources.
    // Two shifted baselines catch fine streaks as well as broad veils.
    vec2 dir=vec2(1.,.017)*inv*(1./inv.y);
    vec3 sum=(texture2D(m2,uv+dir*.028).rgb+texture2D(m2,uv-dir*.028).rgb)*.096;
    sum+=(texture2D(m3,uv+dir*.088).rgb+texture2D(m3,uv-dir*.088).rgb)*.051;
    sum+=(texture2D(m3,uv+dir*.14).rgb+texture2D(m3,uv-dir*.14).rgb)*.02;
    return air*(min(sum,vec3(.68))*.31+bright*.073);
  }
`
