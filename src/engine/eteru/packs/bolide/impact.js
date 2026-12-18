// Polar distortion is locked to the ground. The blast travels outward while
// the central glass gradually cools into a dark, broken plate.
export const crater=[
  `attribute float body;
  varying vec2 ground;
  varying vec4 source;
  void main(){
    source=roots[int(body)];
    ground=position.xy*10.;
    vec3 pos=vec3(source.x+ground.x*source.w,.082,source.y+ground.y*source.w);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`,
  `varying vec2 ground;
  varying vec4 source;
  void main(){
    float age=source.z;
    if(age<0.)discard;
    float r=length(ground),a=atan(ground.y,ground.x+.0001);
    float n=cloud(ground*1.52),fine=cloud(ground*15.);
    float wall=r+.41*n+.14*fine;
    float wave=1.86*sqrt(age)+age*3.86;
    float fade=(1.-smoothstep(.88,.998,phase))*(1.-smoothstep(8.7,9.94,r));
    float size=1.-smoothstep(1.33,2.4,wall);
    float rim=exp(-abs(wall-2.)*5.);
    float channel=fract(5.41*a+.43*n+.28*fine+.42*sin(a*8.+r*.91));
    float crack=exp(-abs(channel-.5)*53.)*(.25+.75*cloud(ground*1.7));
    float pulse=exp(-abs(r-wave+.24*n)*8.)*(1.-smoothstep(.49,1.66,age));
    float echo=exp(-abs(r-.84*wave-.15*n)*20.)*(1.-smoothstep(.34,1.2,age));
    float heatLoss=exp(-age*.84);
    float radial=1.-smoothstep(.3,5.1,r+n);
    float shine=heatLoss*(.29*radial+2.2*rim+crack*radial*8.);
    float flare=max(0.,2.46-r*.32)*exp(-6.*age);
    vec3 col=vec3(.024,.012,.014)*fine+ink*(heatLoss*size*.64+shine*.62)+gold*(shine*shine*.53+flare);
    col+=pulse*(gold*1.86+white*.42)+white*echo*1.16;
    float alpha=sat(size+.87*rim+crack*radial*4.+pulse+echo+flare+.36*radial*heatLoss);
    alpha*=1.-smoothstep(wave,wave+1.6,wall);
    if(alpha<.006)discard;
    gl_FragColor=vec4(grade(col),alpha*fade); FINAL
  }`]

export const shock=[
  `attribute vec2 form;
  varying vec4 attr;
  void main(){
    vec4 root=roots[int(form.x)];
    float age=max(0.,root.z),j=form.y;
    float v=uv.y*2.-1.,a=uv.x*TAU;
    float u=sin(a*19.+sin(a*8.))*.039+.019*sin(a*42.+age*4.);
    float life=step(0.,root.z)*(1.-smoothstep(.89,.998,phase));
    vec3 pos=vec3(root.x,.04,root.y);
    float rad=1.86*sqrt(age)+age*3.86;
    if(j<3.){
      // Three thin fronts with varying curvature and ionization.
      float bend=(j-.76)*.071;
      float radius=(rad*(1.+bend)+u+v*.086)*root.w;
      pos+=vec3(cos(a)*radius,.21+(.13+u)*j+u,sin(a)*radius);
      life*=(1.-smoothstep(.46,1.55,age))*(1.-.18*j);
    }else if(j<8.){
      // Crown sheets reach their apex and fold back into the pressure front.
      float reach=sat(age*3.1),f=uv.y;
      float height=kind==7.?7.:kind==1.?4.:3.52;
      float k=.22+.68*pow(.5+.5*sin(a*(7.+j)+j*2.+u*12.),3.);
      float y=f*height*reach*k*(1.-smoothstep(.29,1.19,age));
      float rr=(.38+reach*(.24*j+.23)+f*(.92+u+sin(a*4.+j)*.63))*root.w;
      pos+=vec3(rr*cos(a),y*root.w,rr*sin(a));
      life*=1.-smoothstep(.22,.96,age);
    }else{
      // Ballistic threads of displaced mantle or a fluted wall of ice.
      float x=uv.x;
      float A=j*2.399963,rand=hash(vec2(j,seed));
      float h=max(.0,age-.16*rand);
      float tm=mix(max(0.,h-.24),h,x);
      float radius=tm*(2.5+rand*5.)+.17;
      float y=tm*(5.2+5.9*hash(vec2(j+.5,seed)))-7.62*tm*tm;
      float wid=(.011+.028*rand)*sin(x*PI);
      if(kind==1.){
        radius=.31+x*(.8+1.8*rand)*sat(age*4.);
        y=x*(1.55+3.46*hash(vec2(j,seed+7.)))*sat(age*4.);
        wid=.18*(1.-x*x);
      }else if(kind==3.){
        A+=x*5.+age*6.;
        radius=(1.-x)*min(4.5,age*9.);
        y=1.18*sin(PI*x)+.46;
        wid=.032;
      }else if(kind==7.){
        y*=1.53;radius*=.48;
      }
      pos+=vec3(radius*cos(A)-wid*v*sin(A),max(.0,y),radius*sin(A)+wid*v*cos(A))*root.w;
      life*=(1.-smoothstep(kind==1.?1.1:.7,kind==1.?2.3:1.55,age))*smoothstep(.02,.17,y)*smoothstep(.0,.06,h);
    }
    attr=vec4(uv,life,j);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`,
  `varying vec4 attr;
  void main(){
    float u=attr.x,v=attr.y,a=attr.z,j=attr.w;
    if(a<.003)discard;
    float z=abs(2.*v-1.);
    vec3 c;
    if(j<3.){
      c=gold*1.32+white*.91;
      a*=exp(-z*z*3.9)*(.54+.68*sin(u*133.+j)*sin(u*173.+clock));
    }else if(j<8.){
      float n=cloud(vec2(u*62.,v*3.-clock*4.)+j);
      c=ink+gold*(.29+n)+white*.23;
      a*=.69*(1.-v)*smoothstep(.25,.68,n)*sin(2.31*v+.72);
    }else{
      c=gold*.88+white*(u*u*.82+.16)+ink*.73;
      a*=exp(-z*2.)*smoothstep(.0,.92,u+.14);
      if(kind==1.)a=.57*attr.z*(.21+z*z+v*.34);
    }
    gl_FragColor=vec4(grade(c),max(0.,a)); FINAL
  }`]

// Two layers of smoke use soft billboards with a moving curl field. A broad
// incandescent mushroom turns to cool ash. A dusty skirt follows the front.
export const smoke=[
  `attribute vec4 mote;
  varying vec4 smokeParams;
  varying float life;
  void main(){
    int i=int(mote.x);
    vec4 root=roots[i];
    float q=mote.y,b=mote.z,c=mote.w,a=q*TAU;
    bool skirt=b<.32;
    float delay=skirt?.17*c:.04+.32*c;
    float age=max(0.,root.z-delay),f=sat(age/2.57);
    float heat=exp(-age*(1.85+1.92*q));
    float rr=(1.-exp(-age*3.))*(.21+b*2.47)+.34*f;
    float rise=age*(3.92-.67*age)*(.48+.69*c);
    if(b>.32&&b<.48){rr*=.34;rise*=.15+1.8*(b-.32);}
    if(kind==7.){rr*=.56;rise*=1.38;}
    if(kind==3.){rr=4.*(1.-sat(age*.67));rise*=.5;a+=age*3.;}
    if(skirt){
      rr=(1.61*sqrt(age)+3.36*age)*(.8+.24*c);
      rise=.13+age*(.18+.65*b);
    }
    vec3 p=vec3(root.x,.12,root.y)+vec3(rr*cos(a),rise,rr*sin(a))*root.w;
    p.xz+=wind*age*age*(.036+.052*c);
    float rad=(.33+1.82*sqrt(age))*(.54+.64*q)*root.w*(skirt?.77:1.);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    mv.xy+=rot(13.*b+.51*age)*(position.xy*rad)*length(modelViewMatrix[0].xyz);
    smokeParams=vec4(uv,heat,c+age*.061);
    life=smoothstep(.0,.087,age)*(1.-smoothstep(skirt?.64:1.1,skirt?1.86:3.26,age))*(1.-smoothstep(.87,.998,phase));
    gl_Position=projectionMatrix*mv;
  }`,
  `varying vec4 smokeParams;
  varying float life;
  void main(){
    if(life<.001)discard;
    vec2 p=smokeParams.xy*2.-1.;
    float d=dot(p,p);
    if(d>1.)discard;
    float heat=smokeParams.z;
    vec2 uv=p*2.+smokeParams.w*11.;
    float shape=cloud(uv+cloud(uv*1.5+clock*.16));
    float detail=cloud(uv*3.7+shape*1.21);
    float n=.66*shape+.34*detail;
    float alpha=smoothstep(.01,.65,1.-d+n*1.03-.62)*(1.-d*.83);
    float light=sat(.74*shape+.28*detail+.36*p.y);
    vec3 soot=mix(vec3(.029,.025,.039),vec3(.19,.178,.184),light*light);
    vec3 flame=ink*(.16+1.55*n)+gold*(.6+n*n*4.)+white*pow(sat(n),3.)*3.1;
    vec3 col=soot+flame*heat*(1.+heat*1.4)+ink*.26*light*sqrt(heat);
    gl_FragColor=vec4(grade(col),alpha*life*.82); FINAL
  }`]
