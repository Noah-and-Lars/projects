#include "CarSim.h"
#include <cstdio>
#include <vector>
#include <chrono>
using namespace CarSim;
const double DT = .001;
Car Fresh(double kmh = 0, int gear = 1)
{
	Car c; c.Place({0, 0, 0}, Quat()); c.In.Brake = 1; for (int i = 0; i < 1500; i++) c.Step(DT); c.In.Brake = 0; c.Brk = 0;
	if (kmh > 0) { c.Vel = {kmh / 3.6, 0, 0}; for (Wheel& w : c.W) w.Omega = kmh / 3.6 / c.P.Radius; c.GearNow = c.GearNext = gear; c.EngOm = std::max(850 / RPM, kmh / 3.6 / c.P.Radius * c.Ratio(gear)); }
	return c;
}
double Beta(const Car& c) { V3 l = c.Rot.Inv(c.Vel); return std::atan2(l.y, std::max(.1, std::fabs(l.x))) * 180 / Pi; }
void Row(const char* what, double got, double want, double tol, const char* u) { printf("%-46s %8.2f  real %7.2f %-4s %s\n", what, got, want, u, std::fabs(got - want) <= tol ? "ok" : "<-- off"); }
void Say(const char* what, bool ok, const char* f, double a = 0, double b = 0, double c = 0) { printf("%-46s %s  ", what, ok ? "ok     " : "<-- bad"); printf(f, a, b, c); puts(""); }
int main()
{
	auto t0 = std::chrono::steady_clock::now(); long steps = 0;
	{ Car c; c.Place({0,0,0}, Quat()); for (int i=0;i<4000;i++,steps++) c.Step(DT); V3 g=c.Rot.Inv(c.Vel); Say("stands still, no creeping", std::fabs(c.Pos.x-c.CgX())<.02&&Len(c.Vel)<.02, "speed %.4f m/s, height off by %.1f mm, pitch %.2f deg", Len(c.Vel), (c.Pos.z-c.P.CgHeight)*1000, std::asin(c.Rot.Rot({1,0,0}).z)*57.3); }
	{ Car c = Fresh(); c.In.Throttle = 1; double t100=0,t200=0,t250=0,vmax=0,g=0,qm=0; double x0=c.Pos.x; for (int i=0;i<90000;i++,steps++){ c.Step(DT); double k=c.Speed()*3.6,t=(i+1)*DT; if(!t100&&k>=100)t100=t; if(!t200&&k>=200)t200=t; if(!t250&&k>=250)t250=t; if(!qm&&c.Pos.x-x0>402.3)qm=t; vmax=std::max(vmax,k); if(k>20&&k<80)g=std::max(g,c.Accel.x/G);}
	  Row("0-100 km/h",t100,3.7,.2,"s"); Row("0-200 km/h",t200,10.3,.4,"s"); Row("0-250 km/h",t250,17.0,.8,"s"); Row("top speed (limited)",vmax,307,4,"km/h"); printf("   quarter mile %.2f s, best pull %.2f g, sideways drift %.2f m\n",qm,g,c.Pos.y); }
	for (int k : {100,200}) { Car c=Fresh(k,k==100?3:5); c.In.Brake=1; double x=c.Pos.x,y=c.Pos.y; int i=0; double lockT=0; while(c.Speed()>.2&&i<20000){c.Step(DT);i++;steps++; if(c.Speed()>4)for(Wheel&w:c.W)if(w.Omega<.5)lockT+=DT;} char b[64]; sprintf(b,"braking %d-0",k); Row(b,c.Pos.x-x,k==100?31.1:118,k==100?1.2:6,"m"); printf("   %.2f s, locked wheels %.2f s, off line %.2f m\n",i*DT,lockT,c.Pos.y-y); }
	for (int drift : {0,1}) { Car c=Fresh(60,3); c.In.Drift=drift; double best=0,sum=0,bsum=0; int m=0; for(int i=0;i<40000;i++,steps++){ double target=8+i*DT*.45; c.In.Steer=1; double e=target-c.Speed(); c.In.Throttle=Clamp(e*.8+.12,0,1); c.In.Brake=0; c.Step(DT); double ay=c.Accel.y/G; if(i>5000){sum+=ay;bsum+=Beta(c);if(++m==1000){best=std::max(best,sum/m);sum=bsum=0;m=0;}} } if(!drift) Row("cornering grip, full right key",best,1.18,.08,"g"); else printf("   same in drift mode %.2f g\n",best); }
	{ Car c=Fresh(120,4); double maxB=0; for(int i=0;i<9000;i++,steps++){ double t=i*DT; c.In.Throttle=.3; c.In.Steer= t<1?0: t<1.6?1: t<2.4?-1: t<3.0?1:0; c.Step(DT); maxB=std::max(maxB,std::fabs(Beta(c))); } Say("quick swerve at 120, keys only",maxB<14&&std::fabs(c.Om.z)<.05,"slides at most %.1f deg, ends turning %.3f rad/s, %.0f km/h",maxB,c.Om.z,c.Speed()*3.6); }
	{ Car c=Fresh(); c.In.Steer=1; c.In.Throttle=1; double w=0; for(int i=0;i<12000;i++,steps++){c.Step(DT); w=std::max(w,std::fabs(Beta(c))*(c.Speed()>5));} Say("full lock + full gas from standstill",c.Speed()*3.6>45&&w<25,"%.0f km/h after 12 s, slides at most %.0f deg",c.Speed()*3.6,w); }
	{ Car c=Fresh(220,6); double maxB=0; for(int i=0;i<8000;i++,steps++){ double t=i*DT; c.In.Throttle=.3; c.In.Steer= t<1?0: t<1.5?1: t<2.2?-1:0; c.Step(DT); maxB=std::max(maxB,std::fabs(Beta(c))); } Say("quick swerve at 220",maxB<12&&std::fabs(c.Om.z)<.05,"slides at most %.1f deg, ends turning %.3f rad/s",maxB,c.Om.z); }
	{ Car c=Fresh(); c.In.Clutch=true; c.In.Throttle=1; double pk=0; for(int i=0;i<1500;i++,steps++){c.Step(DT);pk=std::max(pk,c.Rpm());} double moved=c.Pos.x-c.CgX(); Say("clutch held, full gas: revs, car stays",pk>6900&&std::fabs(moved)<.05,"%.0f rpm, moved %.3f m",pk,moved);
	  c.In.Clutch=false; double slip=0,spin=0; for(int i=0;i<1500;i++,steps++){c.Step(DT); double s=c.W[RL].Omega*c.P.Radius-c.Speed(); slip=std::max(slip,s); if(s>2)spin+=DT;} Say("letting go: wheelspin start",slip>8&&spin>.6,"wheels %.0f km/h faster than the car, spinning %.2f s, car at %.0f km/h",slip*3.6,spin,c.Speed()*3.6); }
	{ Car c=Fresh(60,2); c.In.Drift=true; c.In.Manual=true; c.In.Steer=.6; c.In.Throttle=.35; for(int i=0;i<900;i++,steps++)c.Step(DT); double b0=Beta(c); c.In.Clutch=true;c.In.Throttle=1; for(int i=0;i<350;i++,steps++)c.Step(DT); double r=c.Rpm(); c.In.Clutch=false; double mb=0; for(int i=0;i<1200;i++,steps++){c.Step(DT);mb=std::min(mb,Beta(c));} Say("clutch kick in a bend, 2nd gear",mb<b0-12,"%.0f rpm, slide angle from %.0f to %.0f deg",r,b0,mb); 
	  // hold the drift like a player: keys only, no measuring tools
	  double hold=0,mx=0,avg=0; int cnt=0; for(int i=0;i<12000;i++,steps++){ double b=-Beta(c); c.In.Steer= b>38?-1: b<24?1:0; c.In.Throttle= b>45?0: 1; c.Step(DT); if(b>12&&b<70){hold+=DT;avg+=b;cnt++;} mx=std::max(mx,std::fabs(b)); } Say("holding the drift with keys, 12 s",hold>10&&mx<80,"sliding %.1f s, average %.0f deg, most %.0f deg",hold,cnt?avg/cnt:0,mx); printf("   ends at %.0f km/h, gear %d, %.0f rpm\n",Len(c.Vel)*3.6,c.GearNow,c.Rpm()); }
	{ Car c=Fresh(50,2); c.In.Hand=true; c.In.Steer=1; for(int i=0;i<1300;i++,steps++)c.Step(DT); double yaw=std::atan2(c.Rot.Rot({1,0,0}).y,c.Rot.Rot({1,0,0}).x)*57.3; Say("handbrake turn at 50",yaw>60,"turned %.0f deg in 1.3 s",yaw); }
	{ Car c; Quat q; double an=8/57.3; q.y=-std::sin(an/2); q.w=std::cos(an/2); V3 nn=q.Rot({0,0,1}); for(Ground&g:c.Gnd)g.N=nn; c.Place({0,0,0},q); V3 s=c.Pos; c.In.Brake=1; for(int i=0;i<4000;i++,steps++)c.Step(DT); Say("brake holds on a steep hill",Len(c.Pos-s)<.06,"slipped %.3f m in 4 s",Len(c.Pos-s)); }
	{ Car c=Fresh(80,3); c.Pos.z+=1.0; for(int i=0;i<3000;i++,steps++)c.Step(DT); Say("lands after a 1 m drop",std::fabs(c.Pos.z-c.P.CgHeight)<.03&&c.Rot.Rot({0,0,1}).z>.99,"height off by %.1f mm",(c.Pos.z-c.P.CgHeight)*1000); }
	{ Car c=Fresh(); c.GearNow=c.GearNext=-1; c.In.Throttle=.6; for(int i=0;i<3000;i++,steps++)c.Step(DT); Say("reverse",c.Speed()<-3,"%.0f km/h after 3 s",c.Speed()*3.6); }
	double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t0).count(); printf("%.2f microseconds a step: %.2f%% of a 60 pictures/s frame\n",ms*1000/steps,ms/steps*16.67/16.67*100);
}
