// A curved limb with two cloud scales. The full-screen pass is removed
// below the entry interface. Only the fireball moves into world space.
export const skyPass=[
  `varying vec2 view;
  void main(){
    view=position.xy*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.);
    gl_Position=vec4(position.xy,.99999,1.);
  }`,
  `varying vec2 view;
  uniform float showSky;
  float stars(vec2 p,float freq,float density){
    vec2 g=p*freq,i=floor(g),r=fract(g);
    float n=hash(i),v=hash(i+.3);
    vec2 d=r-vec2(.15+.7*v,.15+.7*hash(i+.7));
    float size=length(d)*freq;
    return step(density,n)*(1.15+.93*sin(v*82.+clock*1.6))*exp(-size*size*.34)*(.14+.97*v);
  }
  void main(){
    if(showSky<.5)discard;
    vec2 p=view;
    p=rot(.116+.082*smoothstep(.04,.31,phase))*p;
    p.x-=phase*.52-.065;
    float h=p.y+.27+.091*p.x*p.x-1.6*smoothstep(launch-.03,launch+.18,phase);
    vec2 uv=vec2(p.x,p.y+.13*phase);
    float starscape=stars(uv,17.,.966)+stars(uv,43.,.911)*.94;
    float dust=cloud(uv*1.45+5.)*.9+cloud(uv*5.)*.3;
    float g=exp(-3.8*abs(uv.y-.64*uv.x-.52+dust*.42));
    vec3 rgb=vec3(.001,.002,.009)+vec3(.031,.055,.13)*(dust*dust)*g;
    rgb+=vec3(.59,.78,1.)*starscape+vec3(.11,.25,.6)*exp(-h*h*83.);
    vec2 water=vec2(p.x*3.1,-sqrt(max(.0,-h))*6.);
    water.x+=.7*water.y+.12*clock;
    float c1=cloud(water*.51),c2=cloud(water*1.8+c1),c3=cloud(water*5.2-c2);
    float bank=smoothstep(.39,.73,c1*.46+c2*.32+c3*.24);
    float coast=cloud(water*.82-28.);
    float night=1.-smoothstep(-2.,1.61,p.x+h);
    vec3 ground=mix(vec3(.002,.021,.063),vec3(.041,.15,.25),coast);
    vec3 earth=mix(ground,vec3(.53,.69,.79),bank*.82);
    earth*=.044+.86*night;
    earth+=vec3(.55,.21,.03)*step(.81,cloud(water*9.))*smoothstep(.66,.93,coast)*(1.-bank)*(1.-night);
    rgb=mix(rgb,earth*(.67+.27*exp(h*1.9)),1.-smoothstep(-.008,.009,h));
    rgb+=vec3(.024,.23,.71)*exp(-abs(h)*13.)+vec3(.21,.76,1.)*exp(-abs(h)*74.);
    vec2 q=vec2(p.x+1.09,h-.041);
    float d=length(q);
    rgb+=vec3(1.,.51,.19)*(.106/(.029+d*d*5.)+.52*exp(-abs(q.y)*87.-abs(q.x)*1.61));
    rgb+=vec3(2.,2.,1.7)*(1.-smoothstep(.036,.054,d));
    rgb+=vec3(.12,.27,.54)*smoothstep(launch-.01,launch+.1,phase);
    gl_FragColor=vec4(grade(rgb),1.-smoothstep(launch+.024,launch+.162,phase)); FINAL
  }`]
