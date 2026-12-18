// Vertex-domain path signature: xyz centre, w half-width and light along
// an individual stroke. "strand" contains static per-instance parameters.
export const slashPath=`
  vec4 evaluatePath(float t,float u,out float light) {
    float q=t/period;
    float phase=q-strand.y+.271;
    if(looping>.5)phase=fract(phase);
    float v=strand.z;
    float history=unit(u*(.97+.16*strand.w)+.024*v);
    float sweep=smoothstep(.0,.56,phase);
    float retention=fade(phase,.035,.23,.54,1.08);
    float cut=(-.82+sweep*1.68-history*.91)*PI_;
    float side=sin(v*4.8+.088)*.11*v;
    float orbit=2.58+side-.088*v;
    float offset=sin(u*PI_)*(.074+.036*v);
    float along=sin(cut)*orbit;
    float z=cos(cut)*orbit;
    float raise=side+heightStep*strand.x;
    float angle=strand.x;
    if(thrust>.5){
      along=6.28*(sweep-.5)-u*2.83;
      raise+=.09*sin(u*6.);
      z=.49*sin(t*5.+u);
    }
    if(whip>.5){
      along=(sweep-.49)*2.1+2.67-5.73*u;
      z=.67*sin(u*10.-t*5.);
      raise+=1.17*sin(u*8.15-t*6.6)*sin(2.84*u);
    }
    if(storm>.5){
      along=(sweep-.49)*3.3+2.9-5.8*u;
      z=1.2+1.6*strand.w+sin(u*PI_)*.55;
      raise+=sin(angle*22.)*.93;
    }
    // A convex wave front receding in depth after the primary cut.
    if(crescent>.5){
      float a=(.5-u)*2.73;
      along=sin(a)*2.36;
      raise+=cos(a)*2.53-1.6;
      z=3.-5.4*smoothstep(.32,1.,phase);
    }
    if(claws>.5)raise+=(loomId.x-1.)*.47;
    float x=along*cos(angle)-raise*sin(angle);
    float y=along*sin(angle)+raise*cos(angle);
    if(loopArc>.5){
      x=along;
      y=.27*sin(cut*2.)+side;
    }
    float soften=history*history;
    vec3 loc=vec3(x,y,z);
    loc.y+=offset*sin(6.7*u+v*1.77+t*7.)+.06*wind.y*soften;
    loc.xz+=.066*wind*soften;
    float dilation=unit(sin(PI_*u));
    float size=v<.5?.6:(.056+.029*strand.w);
    float d=size*thickness*pow(dilation,.67)*(.53+.81*retention);
    float develop=smoothstep(.04,.19,phase-u*.087);
    float pulse=exp(-abs((phase-.36)-u*.25)*8.);
    light=(v<.5?1.:.63)*retention*develop*(.83+.31*pulse);
    return vec4(loc,d);
  }
`
export const flightPath=`
  vec4 evaluatePath(float t,float u,out float light){
    float p=t/period;
    float clock=p+.47+strand.x;
    if(recycle>.5)clock=fract(clock);
    else if(rebound>.5){
      clock=p<.19666667?p/.59:p<.86333333?.33333333+(p-.19666667)*.5:.66666667+(p-.86333333)/.41;
    }else{
      float r=unit(p/contact);
      clock=(r*.82+.18*r*r)*distanceAtHit+max(p-contact,0.)*1.3;
    }
    float f=clock-u*tailLife;
    float h=sin(PI_*f)*strand.y;
    if(rebound>.5)h=abs(sin(1.5*TAU_*f))*(2.99-.89*f)-.9;
    vec3 pos=vec3((f-.5)*6.92,1.31+strand.z+h+.018*wind.x*f,.41*sin(TAU_*f)+wind.y*f*.11+strand.z*.55);
    if(gravity>.5)pos=vec3(strand.z+(f-.9)*lean+wind.x*f*.091,
      strand.y*(1.-f),wind.y*f*.105+strand.w);
    if(circle>.5)pos=vec3(strand.z,strand.y*(1.-f),strand.w);
    float braid=loomId.x;
    float w=loomId.y;
    if(shaft>.5 && gravity<.5){
      // An arrow's laminar core follows its shaft. Turbulence develops
      // behind the nock, leaving the fletching and engraved tip readable.
      float tip=sin(PI_*clock)*strand.y;
      float slope=PI_*cos(PI_*clock)*strand.y;
      float taper=1.-smoothstep(.19,.42,u*tailLife);
      pos.y=mix(pos.y,1.31+strand.z+tip+(f-clock)*slope+.018*wind.x*clock,taper);
      pos.z=mix(pos.z,.41*sin(TAU_*clock)+(f-clock)*.41*TAU_*cos(TAU_*clock)+wind.y*clock*.11+strand.z*.55,taper);
    }
    float phi=6.28*loomId.z+t*5.-u*10.+sin(3.8*u+w*8.+t);
    float twist=braid<.5?0.:tipSize*(.27+.54*w)*bell(u)*(.58+.33*sin(8.*u+3.*t+w));
    if(shaft>.5)twist*=.027+.53*smoothstep(.22,.39,clock-f);
    pos+=vec3(gravity,1.-gravity,0.)*twist*sin(phi)+vec3(0.,0.,twist*cos(phi));
    pos.xz+=.057*wind*u*u;
    float width=tipSize*(braid<.5?bodyWidth:.066+.063*w)*(1.-u*.98);
    float shape=smoothstep(.0,.11,f)*(1.-smoothstep(.85,1.,f));
    if(recycle>.5)shape*=1.-smoothstep(.86,1.,clock);
    if(recycle<.5 && rebound<.5)shape*=1.-smoothstep(contact,contact+.31,p);
    if(recycle<.5)shape*=step(.0,p);
    light=shape*(braid<.5?.96:.61)*smoothstep(.0,.06,u);
    if(shaft>.5)light*=.11+.69*smoothstep(.19,.32,clock-f);

    return vec4(pos,width);
  }
`
export const streamPath=`
  vec4 evaluatePath(float t,float u,out float light){
    float speed=.61+strand.y*.43;
    float orbit=strand.x+t*speed*2.3+u*(8.1+strand.w);
    float k=1.37*bell(u)*arched;
    float amp=(strand.z<.5?.41:1.);
    float curl=turb*amp*(.4*sin(orbit)+.14*sin(orbit*2.+t));
    float path=reversePath>.5?1.-u:u;
    vec3 p=vec3((path-.5)*6.45,1.97+k+.56*sin(u*5.74+t*.73)+curl,
      cos(orbit)*.49*amp+.64*cos(PI_*u+t*.66));
    p.xz+=wind*(.11*u*u);
    if(grounded>.5){
      p=vec3(.69*cos(u*5.74+t*.39)+cos(orbit)*.49,
        .38+.24*sin(orbit),6.78*(u-.5)+wind.y*.09*u);
      p.x+=.029*wind.x*u;
    }
    float pulse=fract(t*speed*.89+strand.w*.5);
    float moving=exp(-abs(pulse-path)*14.);
    float glow=.52+.19*sin(8.*u-3.*t+strand.x)+.45*moving;
    if(looping<.5){
      float front=t/period;
      glow*=fade(front-u*.39,-.06,.08,.51,.73);
    }
    light=glow;
    return vec4(p,bell(u)*(strand.z<.5?.59:.08+.05*strand.y)*(.74+.71*moving));
  }
`
