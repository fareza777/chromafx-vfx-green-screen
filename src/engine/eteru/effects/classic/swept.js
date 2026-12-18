// Sweep an asymmetric lenticular section along the same object-space
// trajectory as the emissive line. The bright leading edge, neutral bevel
// and eroding trailing edge separate physically when viewed from above.
export const sweep=/*glsl*/`
  float light,unused;
  float u=uv.x;
  vec4 crossPoint=evaluatePath(tm,u,light);
  vec3 start=evaluatePath(tm,max(0.,u-.0017),unused).xyz;
  vec3 endPoint=evaluatePath(tm,min(1.,u+.0017),unused).xyz;
  vec3 tangent=normalize(endPoint-start+vec3(.000001));
  vec3 lift=vec3(-sin(strand.x),cos(strand.x),.0);
  if(loopArc>.5)lift=vec3(0.,1.,0.);
  if(crescent>.5||whip>.5||storm>.5||thrust>.5)lift=vec3(0.,.0,1.);
  vec3 across=normalize(cross(tangent,lift)+vec3(.000001));
  vec3 lateral=normalize(cross(across,tangent)+vec3(.000001));
  float twist=.27*cos(tm*3.1+strand.w*3.+4.*u)+.17*strand.w;
  vec2 bevel=vec2(cos(twist),sin(twist));
  vec3 n=bevel.x*across+bevel.y*lateral;
  vec3 b=bevel.x*lateral-bevel.y*across;
  float theta=TAU_*uv.y;
  vec2 section=vec2(cos(theta),sin(theta));
  float radius=crossPoint.w*(.79+.31*sin(u*PI_));
  float torque=.24+.37*pow(max(0.,sin(u*PI_)),.71);
  float blade=section.x-.53+.11*sin(tm*3.1+23.*u)*turb;
  float spine=section.y*torque*(1.-.52*abs(section.x));
  vec3 position3=crossPoint.xyz+radius*(n*blade+b*spine);
  mv=modelViewMatrix*vec4(position3,1.);
  vn=normalMatrix*normalize(n*section.x*torque+b*section.y);
  vp=vec3(section,strand.w);
  vis=light;
`

export const cutSurface=/*glsl*/`
  float u=uv0.x;
  float phase=variation+.76*vp.z;
  float w=vp.x;
  float flow=mist(vec2(u*7.7-tm*1.72,phase+2.7*w));
  float ridges=mist(vec2(u*12.61-tm*3.87,phase+13.69*w+flow));
  float along=sin(3.14159265*u);
  float scallop=(flow-.49)*.54+(ridges-.47)*.34;
  float width=clamp(.65*fwidth(w),.016,.53);
  float weld=abs(w+.48+.6*scallop);
  float hair=exp(-weld/(.022+width))*(.053/(.053+width));
  float streak=abs(w-.051+.43*scallop);
  hair+=.79*exp(-streak/(.019+width))*(.036/(.036+width));
  float edge=smoothstep(.72,.989,w);
  float erosion=smoothstep(-1.,-.39,w+scallop);
  float facing=clamp(abs(dot(normalize(vn),normalize(ve))),0.,1.);
  float fresnel=pow(1.-facing,2.4);
  float locus=exp(-20.*abs(u-.231-.069*sin(3.*tm)));
  float spectral=.6*pow(max(0.,w),6.)+.49*hair+.13*locus;
  vec3 shade=mix(c0*.19,c1,.21+.17*flow);
  col=mix(shade,mix(c1,c2,.68),clamp(.22*fresnel+.25*ridges+spectral,0.,1.));
  col+=c2*(hair*.73+edge*(.47+.71*flow)+.39*fresnel);
  col*=.67+.55*flow;
  a=(.31+.47*flow+.33*hair)*erosion*smoothstep(.025,.31,along);
  a*=.34+.87*pow(max(0.,u),.23);
  if(mode>.65){
    a*=.66;
    col=floor(col*5.+.41)*.2;
  }
`
