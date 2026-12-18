// Each function maps a unit square to one patch of a 3D shell, in metres.
// The vertex shader animates these points, so there is no per-frame mesh allocation.
const {sin:s,cos:c,PI,abs,sqrt,pow}=Math,t=2*PI
const radial=(a,r,y)=>[r*s(a),y,r*c(a)]
const plate=(a,r,z)=>[r*s(a),2.85+r*c(a),z]
const face=(a,x,y,r)=>[x*c(a)+r*s(a),y,r*c(a)-x*s(a)]
const polygon=(a,n)=>c(PI/n)/c(a%(t/n)-PI/n)
export const patches=[1,1,1,1,1,1,2,1,5,12,16,6,6,1,8,2,1,3,2,1,1,2,20,4,8,1,7,1,6,1,9,1,8,8,2,12,1,8,1,24]
export function point(id,u,v,i){
  const x=u*2-1,y=v*2-1,a=t*u,b=t*v,h=5.1*v+.14,n=patches[id],f=t*i/n,k=i?1:-1
  switch(id){
    case 0:return plate(a,v*2.52,.83*(1-v*v))
    case 1:return [x*2.21*pow(v+.001,.61)*(1+.17*s(PI*v)),h+.28*v*c(x*PI*2),1-.91*abs(x)]
    case 2:return [3.7*x,h,.13*(1-x*x)]
    case 3:case 34:return radial(a,(3.66-i*.6)*c(v*1.57),.04+(3.87-i*.46)*s(v*1.57))
    case 4:return radial(a,2.77*c(y*1.57),2.84+2.77*s(y*1.57))
    case 5:return radial(a,2.38,h)
    case 6:return [k*(.12+3.46*u),.47+3.48*v+1.6*u-.55*u*abs(s(6*u*PI))*(1-v),.62-1.6*u*u]
    case 7:return [2.26*x,.11+v*(3.25+2.2*sqrt(1-x*x)),.5-.44*x*x]
    case 8:return face((i-2)*.516,x*.78*(1-.46*pow(abs(y),6)),.18+h-abs(i-2)*.28,2.9+.08*c(x*2))
    case 9:return [(i-5.5)*.62+.37*x*(1-v**7)+.42*v,.07+(4.5+.91*c(i*2.8))*v,.4*c(i*4)+.32*(1-abs(x))]
    case 10:return radial(f+x*.094,1.3+1.43*s(PI*v),h)
    case 11:return face(f,x*1.5,h*.84,2.64)
    case 12:return i<4?face(f*1.5,x*2.1,h*.82,2.1):[2.1*x,i===4?.12:4.29,2.1*y]
    case 13:return radial(a,.82+1.86*y*y,h)
    case 14:return face(f,x*1.45*s(v*PI),h,.68+1.88*s(PI*v)-.55*x*x)
    case 15:return radial(f+v*t*1.59,2.35+.24*c(x*1.57),.64+4.5*v+.63*x)
    case 16:return radial(a,2.32+.94*s(b),2.51+.94*c(b))
    case 17:return face(f,s(a)*2.85,2.92+2.85*c(a),.34*y)
    case 18:return [k*u*3.23,h-.76*u,2.24-3.54*u]
    case 19:return plate(a,(2.43+.32*c(12*a))*v,.4*(1-v))
    case 20:return radial(x*1.52,2.97+.39*c(v*PI),h+.21*s(6*x)*v)
    case 21:return [k*(.23+2.71*s(v*PI)*(1-.28*u)-1.12*u*s(v*PI)),h,.33*s(b)+u*.47]
    case 22:return radial(f+x*.15*(1-v**4),2.28+.81*v,.12+v*(i%2?3.47:5.33))
    case 23:return face(f,x*3.03*(1-v),h,3.03*(1-v))
    case 24:return face(f*2,x*2.4*(1-v),2.79+(i<4?-1:1)*2.67*v,2.4*(1-v))
    case 25:return radial(a,.72+2.99*v*v*v,.07+4.36*s(v*2.12))
    case 26:return [x*2.6,.59+4.43*(1-(i+v)/7)+.31*c(x*1.54),1.37-.86*x*x+.48*v]
    case 27:return plate(a,polygon(a,8)*2.81*v,-.9*(1-v)**2)
    case 28:return face(f,1.34*x,.11+v*(5.83-1.94*abs(x)**1.39),2.44+.08*c(x*3))
    case 29:return radial(a+3*v,.65+2.67*sqrt(v),h+.53*v*s(3*a))
    case 30:return [2.5*s(x*1.54),.12+4.25*c(x*1.54),(i-4)*.69+.22*y]
    case 31:return radial(a,2.33+y*c(a*.5),2.85+y*s(a*.5)+1.15*c(a))
    case 32:return [3.37*x,.41+i*.62+.28*y,.36*y+.52*(1-x*x)]
    case 33:return i===0?plate(a,1.06*v,.52*(1-v*v)):[1.95*s(t*i/7)+.85*v*s(a),2.91+1.95*c(t*i/7)+.85*v*c(a),-.25+.38*(1-v*v)]
    case 35:return [(i-5.5)*.61+.57*s(a)*(1-v**6),.07+(4.42+.87*s(i*7))*v,.48*c(i*2.1)+v+.59*c(a)*(1-v**6)]
    case 36:return radial(a,3.56*v,4.92-2.37*v*v+.23*v*c(12*a))
    case 37:return plate(f+u*.779+.95*v,.37+v*2.31,.46*u)
    case 38:return [3.38*x,.11+2.49*(1-c(v*3.89)),2.51*s(v*3.89)+.34*c(x*4)]
    case 39:return plate(f+u*.256,(.01+2.73*v)*polygon(f+u*.256,8),.64*(1-v))
  }
}
