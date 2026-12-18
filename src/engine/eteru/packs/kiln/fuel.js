import * as T from 'three'

// One instanced draw for the coal bed. Angle and radius use a low-discrepancy
// spiral so the larger pieces stay still when the level of detail changes.
const chunks=[
`
  attribute vec4 grain;
  varying vec3 pos,N;
  varying float temp;
  void main(){
    float i=grain.x;
    vec2 dir=polar(2.39996323*i);
    float size=.062+.24*grain.z*grain.z;
    float radial=1.69*sqrt(grain.w);
    if(mode==0.){
      radial=1.52+1.79*grain.w*grain.w;
      size*=.64;
    }
    vec3 n=normalize(position);
    float shape=.85+.14*sin(23.*n.x+17.*n.z+11.*n.y+i);
    vec3 v=n*size*shape*vec3(1.,.68,.74);
    v.xz=spin(15.71*grain.y)*v.xz;
    pos=vec3(dir.x*radial,.017+.34*size,dir.y*radial)+v;
    if(mode==0.){
      float a=fract(.77*seconds+grain.z);
      pos.y+=(.095+1.01*grain.y)*sin(3.141593*a)*step(.71,grain.w);
    }
    N=n;
    N.xz=spin(15.71*grain.y)*N.xz;
    temp=.57+.49*grain.y-.24*grain.w;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`,`
  varying vec3 pos,N;
  varying float temp;
  void main(){
    vec2 a=flow(pos*8.46);
    vec2 b=flow(pos*23.1+1.91*a.x);
    float chill=1.-sat(dot(normalize(N),normalize(vec3(-pos.x,.86,-pos.z))));
    float coal=sat(temp+.58*a.y+.27*b.x-.53*chill+.048*sin(seconds*4.74+pos.x*4.31));
    float vein=1.-smoothstep(.003,.084,abs(a.x+.29*b.y-.63));
    vec3 stone=vec3(.054,.055,.061)*(.51+.57*b.x)*(.75+.53*N.y);
    vec3 c=stone+ash*(.028+.17*coal)+fire*(.057+1.92*vein)*sq(coal);
    c+=mix(fire,core,.41)*sq(smoothstep(.71,1.,coal))*(.21+2.21*vein);
    gl_FragColor=vec4(c,fade);
    FINISH
  }
`]
export function fuel(group,layer,r,lod){
  const count=[231,184,137,93][lod]
  const g=new T.InstancedBufferGeometry().copy(new T.IcosahedronGeometry(1,lod>1?0:1))
  const data=new Float32Array(count*4)
  for(let i=0;i<count;i++)data.set([i,(.317*i+.12)%1,(i*.231109)%1,(i*.743113)%1],4*i)
  g.setAttribute('grain',new T.InstancedBufferAttribute(data,4))
  g.instanceCount=count
  const mesh=layer(group,'Cracked fuel',g,chunks,1)
  mesh.material.depthWrite=true
  if(r.id===207||r.id===222)mesh.scale.set(1.47,1,.43)
}
