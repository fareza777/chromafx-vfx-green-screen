// A thin, camera-facing sheet on a curved 3D centreline holds the smallest
// tongues of fire. Their size is below one ray step in the main gas volume.
export const veils=[
`
  attribute vec4 lot;
  uniform vec3 extent;
  uniform float lift;
  varying vec2 coord;
  varying vec3 thermals;
  void main(){
    float t=seconds,v=position.x,u=.5+.5*position.y;
    float age=fract(lot.y+t*(.38+.71*lot.z));
    float warm=sin(3.141593*age);
    float h=(.014+.28*lot.z+.49*lot.w*lot.w)*u;
    float azimuth=6.283185*lot.x+1.23*sin(1.7*age)-.47*h;
    float distance=(.31+.25*lot.y)*(1.-.91*u);
    float curl=9.7*u-4.1*t+lot.z*17.;
    vec2 fold=polar(curl*.67)*(.024+.049*u)*swirl;
    vec2 p=extent.xz*(distance*polar(azimuth)+fold)+gust*h*(.38+.62*h)*lift;
    vec4 center=modelViewMatrix*vec4(p.x,h*extent.y,p.y,1.);
    float size=extent.x*(.033+.097*lot.w)*(.28+.73*warm);
    center.x+=length(modelViewMatrix[0].xyz)*size*v;
    gl_Position=projectionMatrix*center;
    coord=vec2(v,u);
    thermals=vec3(warm,lot.y,age);
  }
`,`
  varying vec2 coord;
  varying vec3 thermals;
  uniform float plume;
  void main(){
    float u=coord.y,v=coord.x;
    vec3 loc=vec3(v*.52,3.8*u-1.6*seconds,thermals.y*19.);
    vec2 n=flow(loc),m=flow(loc*2.7+n.x);
    float ridge=abs(v+.64*(n.x-.5)+.22*(m.x-.5));
    float fold=exp2(-7.*ridge);
    float w=(1.-v*v)*sin(3.141593*sqrt(sat(u)));
    float tongue=w*(.34+.96*fold)*(.32+.87*n.y);
    float burn=1.-smoothstep(.19,.81,u+.1*thermals.z-.23*m.x);
    vec3 color=mix(ash,fire*1.68,smoothstep(.04,.31,u))+core*fold;
    color=mix(vec3(.086,.091,.11),color,burn);
    gl_FragColor=vec4(color,.69*tongue*thermals.x*fade*plume);
    FINISH
  }
`]
