import {field} from './field.js'

export const sheet=[
  field+`
    attribute vec2 stream;
    varying vec4 sheet;
    varying vec3 point,normalEye,eye;
    void main(){
      float layer=stream.x,arm=stream.y;
      float u=uv.x,v=uv.y;
      if(layer>.0){
        v=.5+.36*sin(u*6.28*1.7-beat*2.+layer*2.7)+(v-.5)*.24;
      }
      vec3 p=currentAt(family,u,v,layer,arm);
      point=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      eye=mv.xyz;
      vec3 n=vec3(0.);
      if(detail>.5){
        float eps=.0028;
        vec3 dx=currentAt(family,u+eps,v,layer,arm)-p;
        vec3 dy=currentAt(family,u,v+eps,layer,arm)-p;
        n=unit(cross(dx,dy));
      }
      normalEye=normalMatrix*n;
      sheet=vec4(uv,layer,arm);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 sheet;
    varying vec3 point,normalEye,eye;
    // Signed distances to the walls of individual bubbles within each crest.
    float suds(vec2 coord){
      vec2 grain=noiseAt(floor(coord));
      vec2 p=fract(coord)-.5+.25*(grain-.5);
      float d=length(p)-(.12+.26*grain.r);
      float aa=clamp(.65*fwidth(d),.025,.34);
      float wall=fade(.012,.036+aa,abs(d));
      return mix(.37+.62*smoothstep(-aa,aa,d)+.47*wall,1.,smoothstep(.19,.32,aa));
    }
    void main(){
      float x=sheet.x,y=sheet.y,layer=sheet.z;
      float v=2.*y-1.;
      bool crown=family>2.5;
      bool drop=family==2.;
      bool bowl=family==1.&&sheet.w>2.5;
      float age=family<3.5?surge.x:surge.y;
      vec2 advect=dir(beat)*vec2(.68,.24);
      vec2 flow=vec2(8.7*x,y*1.59)+vec2(0.,sheet.w*4.8+seed)+advect;
      if(drop||crown)flow=point.xz*1.4+vec2(.82,-.24)*point.y+advect;
      if(bowl){
        vec2 st=mode==0.?dir(orbit.y*(5.6*y-beat)):dir(4.62*y+(sink==1.?-beat:beat));
        flow=mat2(st,vec2(-st.y,st.x))*point.xz*1.16+.053*advect;
      }
      // Stretch the short-wave perturbations along the streamlines. A
      // second, finer field perforates the top film at the end of a flight.
      vec2 offset=noiseAt(2.17*flow);
      vec2 map=flow+offset*.27+.12*noiseAt(4.7*flow+offset*.92);
      float a=noiseAt(map*vec2(3.2,5.3)).x;
      vec2 mid=noiseAt(map*vec2(7.5,12.)+advect+.81*a);
      vec2 tiny=noiseAt(map*29.+mid*.7);
      float h=.49*a+.29*mid.r+.16*tiny.g+.06*tiny.r;
      float rip=.5*(mid.r+tiny.g);
      float waves=h-.5;
      float support=min(y,1.-y);
      float edgeDist=support-.024;
      float decay=.0;
      if(crown){
        decay=smoothstep(.22,mode==5.?1.39:.93,age);
        edgeDist=1.-y-.015;
      }
      edgeDist+=.21*waves+.067*(tiny.r-.5);
      float lace=fade(.015,.097,abs(edgeDist));
      float tear=h-.15+support*.21-.155*pow(abs(v),4.);
      if(crown)tear=h-.19-.35*decay-.16*pow(y,3.);
      if(drop){
        tear=h-.19-.11*pow(y,3.);
        lace=.18*pow(abs(v),5.);
        edgeDist=.45;
      }
      float aa=clamp(.57*fwidth(tear),.018,.17);
      float holes=smoothstep(-aa,aa,tear);
      float rim=fade(0.,.04+aa,abs(tear));
      float mask=smoothstep(-.012,.037+aa*.39,edgeDist)*holes;
      float body=1.;
      if(family==0.){
        float split=(1.-stage.x)*(.68+.32*cos(3.15*v));
        if(mode!=4.)mask*=smoothstep(.0,.08,min(x,1.-x));
        mask*=smoothstep(-.29,.21,abs(x-.5)+.48*h-split*.86);
        body*=.3+.7*stage.x;
      }else if(family==1.){
        mask*=smoothstep(.0,.14,min(x,1.-x));
      }else if(crown){
        mask*=smoothstep(.0,.18,y)*fade(.56,1.,decay);
      }
      mask*=smoothstep(.014,.19,point.y)*life;
      // Use the surface frame for smooth highlights, then perturb it with
      // filtered normal detail. No normal or reflection maps are needed.
      vec3 V=unit(-eye);
      vec3 n=unit(cross(dFdx(eye),dFdy(eye)));
      vec3 surf=dot(normalEye,V)<0.?-normalEye:normalEye;
      if(detail>.5)n=unit(mix(n,surf,.91));
      vec2 shift=(mid-.5)*.64+(tiny-.5)*.35;
      n=unit(n+vec3(shift*chaos*(drop?.72:1.),.14*waves));
      float cosine=abs(dot(V,n));
      vec3 R=reflect(-V,n);
      vec3 T=refract(-V,n,.7502);
      float fresnel=.022+.978*pow(sat(1.-cosine),3.89);
      float sky=smoothstep(-.16,.33,R.y+.27*waves);
      vec3 lightA=unit(vec3(-.6,.59,.56)),lightB=unit(vec3(.4,.69,-.74));
      float hot=sat(dot(R,lightA)),rimLight=sat(dot(R,lightB));
      float spec=pow(hot,95.)*2.5+pow(rimLight,116.)*2.8;
      float crest=pow(hot,18.)+.83*pow(rimLight,23.);
      vec3 env=mix(deep*.21,white*(.24+.19*h),sky)+white*crest;
      // Beer attenuation through the body and focusing of transmitted light.
      float path=(.18+.63*bell(y)+.17*mid.g)/max(.37,abs(dot(n,T)));
      vec3 trans=exp(-vec3(2.4,.86,.46)*path);
      float caustic=exp2(-24.*abs(h-.59+.08*T.x));
      float burn=exp2(-45.*abs(h-.42-.11*offset.y));
      float back=.41+.51*sky+.34*waves;
      vec3 color=mix(deep*.36,sea*(.43+back*.51),trans*.78+.12);
      color+=white*(.011+.028*burn+.079*caustic)*trans;
      color=mix(color,env,.10+.48*fresnel);
      float foam=sat(.54*lace+.55*rim+.63*smoothstep(.625,.81,h+.106*mid.g));
      float filigree=fade(.008,.047,abs(.64-h-.17*mid.g));
      foam=sat(foam+.19*filigree*(.11+abs(v))+.16*layer);
      if(drop)foam*=.08+.5*pow(abs(v),6.);
      if(crown)foam=sat(foam+.64*pow(y,5.)+.13*decay);
      if(detail>.5)foam*=suds(map*14.5+mid*.54);
      color=mix(color,white*(.45+.53*back+.26*tiny.r),sat(foam));
      color+=white*(spec*.78+.12*crest+.14*fresnel+.08*rim);
      float transmission=.48+.22*h+.29*foam+.21*fresnel+.13*rim;
      if(crown)transmission+=.17;
      if(drop){
        float centerY=mode==0.?mix(.55,2.58,surge.w)-1.12*surge.z:2.58-1.08*surge.z;
        float center=length(vec2(point.x,point.y-centerY));
        color+=white*(.26*exp(-2.87*center)+.21*fresnel);
        transmission+=.14;
      }
      if(bowl){
        float depth=smoothstep(.0,.54,y);
        mask=life*fade(.79,.99,y+.13*waves);
        transmission=.94;
        color=mix(deep*.036,color*.61,depth);
        color+=white*depth*(.08*filigree+.09*crest);
      }
      if(mode==0.||mode>=6.){
        float depthFade=smoothstep(.13,1.17,point.y);
        float network=exp(-31.*abs(h-.44+.093*mid.g));
        color*=.62+.31*depthFade+.21*sky;
        color+=sea*(.36+.44*network)*transmission;
        color+=white*(.19*network+.12*spec+.24*lace)*depthFade;
        transmission+=.15;
        if(mode==0.&&family==0.){
          float silk=exp(-19.*abs(v-.47+.24*sin(9.*x+beat*2.)+.19*waves));
          vec3 gleam=sheet.w>.5?vec3(1.,.38,.048):sea;
          float tip=smoothstep(.15,.83,x);
          color=mix(color,gleam*(1.32+.56*crest),.38*tip*silk);
          color+=gleam*(.071+.94*silk)*tip;
        }
        if(mode==0.&&bowl){
          float eyeDepth=smoothstep(.0,.27,y);
          color=mix(deep*.024,color*(.46+.33*y),eyeDepth);
          transmission=1.;
        }
      }
      if(look==2.)color+=white*(.18*filigree+.11*lace);
      if(look==3.){
        color=mix(mix(deep,sea,smoothstep(.39,.5,h)),white,smoothstep(.46,.51,foam+.38*fresnel));
        transmission+=.34;
      }
      gl_FragColor=vec4(grade(color),mask*body*sat(transmission));
      FINAL
    }`
]

// Narrow glistening strands carry the eye along the outside of each arc.
// Width is expanded in view space, so the strands always stay rounded.
export const strands=[
  field+`
    attribute vec4 pick;
    varying vec4 edge;
    vec3 guide(float u){
      float layer=pick.w;
      float side=step(.5,pick.x);
      float v=mix(.069,.93,side)+.042*sin(21.*u+beat*2.+pick.y*TAU);
      float arm=family==1.?floor(pick.z*3.):mode==0.?floor(pick.z*2.):0.;
      vec3 p=currentAt(family,u,v,layer,arm);
      p.y+=.14*pick.y*sin(PI*u);
      p.xz+=.144*pick.z*dir(beat+u*11.+pick.x*TAU);
      return p;
    }
    void main(){
      float u=uv.x;
      vec3 p=guide(u);
      vec3 d=mat3(modelViewMatrix)*(guide(min(u+.002,1.))-guide(max(u-.002,0.)));
      vec2 n=vec2(-d.y,d.x)/max(.000001,length(d.xy));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float w=(.013+.046*pick.y*pick.y)*sqrt(bell(u));
      mv.xy+=n*position.y*w*length(modelViewMatrix[0].xyz);
      edge=vec4(u,position.y,pick.y,p.y);
      gl_Position=projectionMatrix*mv;
    }`,
  `
    varying vec4 edge;
    void main(){
      float u=edge.x;
      float n=noiseAt(vec2(u*68.,edge.z*115.)+2.*dir(beat)).x;
      float core=exp(-sq(edge.y)*6.8);
      float a=bell(u)*core*(.093+.59*n)*life*smoothstep(.04,.31,edge.w);
      if(family==0.)a*=stage.x;
      gl_FragColor=vec4(white*.57,a);
      FINAL
    }`
]
