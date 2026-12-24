// CarSim: the driving physics of the BMW, free of Unreal so it can be tested on its own.
// Units: metres, seconds, newtons, radians. Axes as in Unreal: X forward, Y right, Z up.
#pragma once
#include <cmath>
#include <algorithm>

namespace CarSim
{
struct V3
{
	double x = 0, y = 0, z = 0;
	V3 operator+(const V3& b) const { return {x + b.x, y + b.y, z + b.z}; }
	V3 operator-(const V3& b) const { return {x - b.x, y - b.y, z - b.z}; }
	V3 operator*(double s) const { return {x * s, y * s, z * s}; }
	V3& operator+=(const V3& b) { x += b.x; y += b.y; z += b.z; return *this; }
};
inline double Dot(const V3& a, const V3& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 Cross(const V3& a, const V3& b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline double Len(const V3& a) { return std::sqrt(Dot(a, a)); }
inline V3 Norm(const V3& a) { double l = Len(a); return l > 1e-9 ? a * (1 / l) : V3{0, 0, 1}; }
inline double Clamp(double v, double lo, double hi) { return v < lo ? lo : v > hi ? hi : v; }
inline double Smooth(double v, double a, double b) { double t = Clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
inline double Sign(double v) { return v < 0 ? -1 : 1; }

struct Quat
{
	double x = 0, y = 0, z = 0, w = 1;
	V3 Rot(const V3& v) const { V3 q{x, y, z}; V3 t = Cross(q, v) * 2; return v + t * w + Cross(q, t); }
	V3 Inv(const V3& v) const { V3 q{-x, -y, -z}; V3 t = Cross(q, v) * 2; return v + t * w + Cross(q, t); }
	void Spin(const V3& o, double dt) // o = turning speed in world axes
	{
		double hx = o.x * dt * .5, hy = o.y * dt * .5, hz = o.z * dt * .5;
		double nx = x + hx * w + hy * z - hz * y, ny = y + hy * w + hz * x - hx * z, nz = z + hz * w + hx * y - hy * x, nw = w - hx * x - hy * y - hz * z;
		double l = 1 / std::sqrt(nx * nx + ny * ny + nz * nz + nw * nw); x = nx * l; y = ny * l; z = nz * l; w = nw * l;
	}
};

constexpr double Pi = 3.14159265358979, G = 9.81, RPM = 30 / Pi;
enum { FL, FR, RL, RR };

struct Params
{
	// body. 1618 kg with a full tank (magazine test) + driver
	double Mass = 1693, FrontShare = .52, Wheelbase = 2.836, HalfTrack = .806, CgHeight = .49;
	V3 Inertia{560, 2450, 2650};
	double CdA = .80, LiftF = .06, LiftR = .13;      // drag and downforce areas, m2
	double Radius = .3405, WheelInertia = 1.5;
	// suspension, per wheel
	double SpringF = 52000, SpringR = 58000, BumpF = 3600, BumpR = 3900, ReboundF = 5600, ReboundR = 6000, ArbF = 42000, ArbR = 15000;
	double Travel = .065, StopRate = 450000;
	// tyres: grip, load sensitivity, slip at the best grip, share left when sliding
	double MuXF = 1.40, MuXR = 1.52, MuYF = 1.27, MuYR = 1.34, LoadSens = .10, RefLoad = 4200;
	double PeakKappa = .085, PeakAlpha = .125, Shape = 1.42, RelaxX = .12, RelaxY = .30, RollRes = .011;
	// engine and gearbox
	double EngineInertia = .19, Idle = 850, Redline = 7200, ClutchMax = 1250;
	double Gear[9] = {-3.478, 5.000, 3.200, 2.143, 1.720, 1.313, 1.000, .823, .640}, Final = 3.154, Efficiency = .93, ShiftTime = .12;
	double DiffPreload = 90, DiffLock = .38;
	// brakes and steering
	double BrakeF = 4600, BrakeR = 2700, HandBrake = 4200, MaxSteer = .64;
	double TopSpeed = 307 / 3.6;
};

struct Input
{
	double Throttle = 0, Brake = 0, Steer = 0; // steer: -1 left .. 1 right, already smooth or a raw key
	bool Hand = false, Clutch = false;
	bool Up = false, Down = false;             // one step per press
	bool Manual = false, Drift = false;        // Drift: traction control off, more steering help
};

struct Ground { V3 P{0, 0, 0}, N{0, 0, 1}; double Grip = 1; bool Hit = true; };

struct Wheel
{
	double Omega = 0, Angle = 0, Comp = 0, CompV = 0, Load = 0, Kappa = 0, TanA = 0, Slip = 0, Abs = 1, Fx = 0, Fy = 0, SlideSpeed = 0;
	bool Contact = false; V3 Point;
};

class Car
{
public:
	Params P; Input In; Ground Gnd[4]; Wheel W[4];
	V3 Pos, Vel, Om; Quat Rot;               // Pos = centre of gravity
	double EngOm = 850 / RPM, Steer = 0, SteerIn = 0, Thr = 0, Brk = 0, Tc = 1, ShiftT = 0, KickT = 0, ClutchTq = 0, Engage = 1, ShiftLock = 0, Tail = 0, TailV = 0, Esc = 0;
	int GearNow = 1, GearNext = 1;           // -1 reverse, 0 neutral, 1..8
	bool Limiter = false; V3 Accel;          // in car axes, for the camera and the tests

	double CgX() const { return P.Wheelbase * (P.FrontShare - .5); }
	V3 Hub(int i) const { return {(i < 2 ? .5 : -.5) * P.Wheelbase - CgX(), (i & 1 ? 1 : -1) * P.HalfTrack, P.Radius - P.CgHeight}; }
	double StaticLoad(int i) const { return P.Mass * G * (i < 2 ? P.FrontShare : 1 - P.FrontShare) * .5; }
	double Speed() const { return Rot.Inv(Vel).x; }
	double Rpm() const { return EngOm * RPM; }
	double Ratio(int g) const { return g == 0 ? 0 : P.Gear[g < 0 ? 0 : g] * P.Final; }

	void Place(const V3& groundPoint, const Quat& q)
	{
		Rot = q; Vel = Om = V3(); Pos = groundPoint + q.Rot({CgX(), 0, P.CgHeight});
		for (Wheel& w : W) w = Wheel();
		EngOm = P.Idle / RPM; GearNow = GearNext = 1; Tail = TailV = Esc = 0; Steer = SteerIn = Thr = Brk = ShiftT = KickT = 0; Tc = 1;
	}

	// torque of the S58 engine at full throttle: 650 Nm from 2750 to 5950 rpm, then about 415 kW
	double FullTorque(double rpm) const
	{
		if (rpm < 1000) return 260 * Clamp(rpm / 600, 0, 1);
		if (rpm < 2750) return 260 + (650 - 260) * Smooth(rpm, 600, 2750);
		if (rpm < 5950) return 650;
		return rpm < 6900 ? std::min(650., 415000 / (rpm / RPM)) : (415000 / (6900 / RPM)) * (1 - (rpm - 6900) / 2600);
	}

	void Shift(int g) { if (g == GearNow && ShiftT <= 0) return; GearNext = std::max(-1, std::min(8, g)); ShiftT = P.ShiftTime; }

	void Gearbox(double dt)
	{
		double v = Speed(), wheel = .5 * (W[RL].Omega + W[RR].Omega);
		ShiftLock = std::max(0., ShiftLock - dt);
		if (In.Up || In.Down)
		{
			int to = GearNext + (In.Up ? 1 : -1); In.Up = In.Down = false;
			bool ok = to >= 1 && to <= 8 ? wheel * Ratio(to) * RPM < P.Redline + 150 : to == -1 || to == 0 ? std::fabs(v) < 3 || to == 0 : false;
			if (ok) Shift(to);
		}
		else if (!In.Manual && ShiftT <= 0 && ShiftLock <= 0 && GearNow > 0 && !In.Clutch && KickT <= 0)
		{
			// automatic: judge by road speed, so wheelspin does not cause an upshift
			double road = std::max(v, 0.) / P.Radius, rpm = std::max(road, std::min(wheel, road * 1.15)) * Ratio(GearNow) * RPM;
			double load = std::max(Thr, Brk * .6), up = 2600 + (P.Redline - 150 - 2600) * Smooth(load, .15, .92);
			if (In.Drift) up = P.Redline - 100;
			double down = 1300 + 2500 * Smooth(load, .3, 1);
			if (rpm > up && GearNow < 8) { Shift(GearNow + 1); ShiftLock = .35; }
			else if (GearNow > 1 && rpm < down && road * Ratio(GearNow - 1) * RPM < up - 500) { Shift(GearNow - 1); ShiftLock = In.Drift ? .6 : .25; }
		}
		if (ShiftT > 0 && (ShiftT -= dt) <= P.ShiftTime * .5) GearNow = GearNext;
	}

	void Step(double dt)
	{
		const V3 X = Rot.Rot({1, 0, 0}), Y = Rot.Rot({0, 1, 0}), Z = Rot.Rot({0, 0, 1});
		const V3 lv = Rot.Inv(Vel); const double v = lv.x, av = std::fabs(v), speed = Len(Vel);

		// --- pedals and steering: keys are on/off, feet and hands are not
		auto go = [dt](double& s, double t, double up, double dn) { double r = (std::fabs(t) > std::fabs(s) ? up : dn) * dt; s += Clamp(t - s, -r, r); };
		go(Thr, In.Throttle, 7, 12); go(Brk, In.Brake, 8, 14);
		double rate = 5.5 - 3.0 * Smooth(speed, 8, 45); if (In.Steer * SteerIn < 0) rate *= 1.7; go(SteerIn, In.Steer, rate, rate * 1.5);
		double limit = std::min(P.MaxSteer, std::atan(P.Wheelbase * 11.5 / std::max(v * v, 1.)) + P.PeakAlpha * (In.Drift ? 1.5 : 1.0));
		double rear = v > 3 ? std::atan2(lv.y - .5 * P.Wheelbase * Rot.Inv(Om).z, v) : 0;     // how far the tail slides
		TailV += ((rear - Tail) / dt - TailV) * std::min(1., dt / .04); Tail = rear;             // and how fast that grows
		double dead = In.Drift ? .10 : .12, live = Smooth(v, 3, 9), help = live * ((In.Drift ? .90 : .85) * Sign(rear) * std::max(0., std::fabs(rear) - dead) + (In.Drift ? .16 : .12) * Clamp(TailV, -2.5, 2.5) * Smooth(std::fabs(rear), .06, .16));
		Esc = In.Drift || KickT > 0 || In.Hand ? 0 : live * Sign(rear) * Clamp((std::fabs(rear) + .10 * std::max(0., TailV * Sign(rear)) - .10) * 9, 0, 1);   // stability control: brakes one front wheel
		double want = Clamp(SteerIn * limit + help, -P.MaxSteer, P.MaxSteer); Steer += Clamp(want - Steer, -9 * dt, 9 * dt);

		Gearbox(dt);
		V3 F = V3{0, 0, -G} * P.Mass, T;

		// --- air
		double q = .6 * speed; F += Vel * (-q * P.CdA);
		double ax = .5 * P.Wheelbase; auto push = [&](const V3& f, const V3& r) { F += f; T += Cross(r, f); };
		push(Z * (-q * speed * P.LiftF), X * (ax - CgX())); push(Z * (-q * speed * P.LiftR), X * (-ax - CgX()));

		// --- suspension
		double s0[4], pre[4];
		for (int i = 0; i < 4; i++)
		{
			Wheel& w = W[i]; double k = i < 2 ? P.SpringF : P.SpringR; pre[i] = StaticLoad(i) / k;
			V3 h = Rot.Rot(Hub(i)), p = Pos + h; double un = Dot(Z, Gnd[i].N);
			double d = Gnd[i].Hit && un > .2 ? Dot(p - Gnd[i].P, Gnd[i].N) / un : 9; double c = std::max(P.Radius - d, -pre[i]);
			w.Contact = Gnd[i].Hit && un > .2 && P.Radius - d > -pre[i]; w.Comp = c;
			w.CompV = w.Contact ? -Dot(Vel + Cross(Om, h), Gnd[i].N) / un : 0; w.Point = p - Z * std::min(d, P.Radius + pre[i]); s0[i] = c;
		}
		// --- tyres
		double tyreTq[4] = {};
		for (int i = 0; i < 4; i++)
		{
			Wheel& w = W[i]; bool f = i < 2; w.Load = w.Fx = w.Fy = w.Slip = w.SlideSpeed = 0;
			if (!w.Contact) { w.Kappa = w.TanA = 0; continue; }
			double k = f ? P.SpringF : P.SpringR, c = w.CompV > 0 ? (f ? P.BumpF : P.BumpR) : (f ? P.ReboundF : P.ReboundR);
			w.Load = std::max(0., k * (w.Comp + pre[i]) + c * w.CompV + (f ? P.ArbF : P.ArbR) * .5 * (s0[i] - s0[i ^ 1]) + P.StopRate * std::max(0., w.Comp - P.Travel));
			const V3 n = Gnd[i].N; double st = f ? Steer * (1 + (Steer * (i & 1 ? 1 : -1) > 0 ? .06 : -.02)) : 0;
			V3 fw = X * std::cos(st) + Y * std::sin(st); fw = Norm(fw - n * Dot(fw, n)); V3 rt = Cross(n, fw);
			V3 r = w.Point - Pos, cv = Vel + Cross(Om, r); double vx = Dot(cv, fw), vy = Dot(cv, rt), wr = w.Omega * P.Radius, sx = wr - vx;
			double ref = std::max(std::fabs(vx), std::fabs(wr));
			w.Kappa = Clamp((w.Kappa + dt * sx / P.RelaxX) / (1 + dt * ref / P.RelaxX), -1.2, 1.2);
			w.TanA = Clamp((w.TanA + dt * vy / P.RelaxY) / (1 + dt * ref / P.RelaxY), -1.6, 1.6);
			double calm = .004 * (1 - Smooth(ref, 1, 6)), kx = (w.Kappa + calm * sx) / P.PeakKappa, ky = (w.TanA + calm * vy) / P.PeakAlpha;
			double rho = std::sqrt(kx * kx + ky * ky); w.Slip = rho; w.SlideSpeed = std::sqrt(sx * sx + vy * vy);
			if (rho > 1e-7)
			{
				double B = std::tan(Pi / (2 * P.Shape)), m = std::sin(P.Shape * std::atan(B * rho)) / rho;
				double g = Gnd[i].Grip * w.Load * (1 - P.LoadSens * (w.Load / P.RefLoad - 1));
				w.Fx = g * m * kx * (f ? P.MuXF : P.MuXR); w.Fy = -g * m * ky * (f ? P.MuYF : P.MuYR);
			}
			tyreTq[i] = w.Fx * P.Radius;
			push(n * w.Load + fw * w.Fx + rt * w.Fy, r);
		}

		// --- engine
		double ratio = Ratio(GearNow), wheel = .5 * (W[RL].Omega + W[RR].Omega), in = wheel * ratio, rpm = Rpm();
		double thr = Thr; if (rpm > P.Redline) Limiter = true; if (rpm < P.Redline - 120) Limiter = false; if (Limiter) thr = 0;
		if (v > P.TopSpeed) thr *= Clamp(1 - (v - P.TopSpeed) * .8, 0, 1);
		double lr = W[RL].Load + W[RR].Load + 1, a0 = W[RL].Load / lr, a1 = W[RR].Load / lr;     // judge by the loaded wheel, not the light inner one
		double slipR = std::max(0., a0 * W[RL].Kappa + a1 * W[RR].Kappa), sideR = slipR > .3 * P.PeakKappa ? a0 * W[RL].Slip + a1 * W[RR].Slip : 0;
		KickT = std::max(0., KickT - dt);
		if (!In.Drift && KickT <= 0 && GearNow > 0) { double over = (std::max(slipR / P.PeakKappa, .75 * sideR) - .92) * 2.2; Tc += Clamp(1 - over - Tc, -30 * dt, 9 * dt); Tc = Clamp(Tc, .03, 1); } else Tc = 1;
		if (!In.Clutch) thr *= Tc;
		double drag = 22 + .012 * rpm, tq = thr * (FullTorque(rpm) + drag) - drag * Smooth(rpm, 300, 1000);
		if (rpm < P.Idle) tq += std::min(180., (P.Idle - rpm) * 1.6);
		if (ShiftT > 0 && !In.Clutch) tq = GearNext > GearNow || ShiftT < P.ShiftTime * .5 ? std::min(tq, 260.) : tq;

		// --- clutch: Shift opens it at once, letting go closes it in a blink
		if (In.Clutch) Engage = std::max(0., Engage - dt / .03);
		else { if (Engage < .5 && EngOm > in + 60 && GearNow > 0) KickT = 1.1; Engage = std::min(1., Engage + dt / .05); }
		double bite = KickT > 0 ? 1 : Clamp((rpm - 1150) / 2100, 0, 1); if (in * RPM > 1250) bite = 1;    // pulls away smoothly by itself
		double cap = GearNow == 0 ? 0 : P.ClutchMax * Engage * bite * (ShiftT > 0 ? .55 : 1);
		double drv = 2 * P.WheelInertia / std::max(ratio * ratio, 1e-6) + .02;
		ClutchTq = Clamp((EngOm - in) / (dt * (1 / P.EngineInertia + 1 / drv)) * .5 + (ShiftT > 0 ? 0 : .5 * tq * (Engage > .99 && bite >= 1)), -cap, cap);
		EngOm = std::max(0., EngOm + (tq - ClutchTq) / P.EngineInertia * dt);
		double axle = ClutchTq * ratio * (ClutchTq * wheel * ratio > 0 ? P.Efficiency : 1);
		double dw = W[RL].Omega - W[RR].Omega, lock = P.DiffPreload + P.DiffLock * std::fabs(axle), dif = Clamp(dw * P.WheelInertia / (2 * dt) * .5, -lock, lock);

		// --- wheels and brakes
		for (int i = 0; i < 4; i++)
		{
			Wheel& w = W[i]; bool f = i < 2; double t = -tyreTq[i]; if (!f) t += axle * .5 + (i == RL ? -dif : dif);
			double b = Brk * (f ? P.BrakeF : P.BrakeR);
			if (av > 2.5 && Brk > .05) { double e = w.Slip > 1e-3 ? -w.Kappa / P.PeakKappa * std::max(1., .8 * w.Slip) : 0; w.Abs = Clamp(w.Abs + (e > 1.0 ? -45 * (e - 1) : 9 * (1 - e)) * dt, .08, 1); } else w.Abs = 1;
			b *= w.Abs; if (!f && In.Hand) b += P.HandBrake; if (f && (i == FL ? -Esc : Esc) > 0) b += std::fabs(Esc) * 3200 * (w.Kappa < -P.PeakKappa ? .1 : 1); b += P.RollRes * w.Load * P.Radius;
			w.Omega += t / P.WheelInertia * dt; double db = b / P.WheelInertia * dt; w.Omega = std::fabs(w.Omega) <= db ? 0 : w.Omega - Sign(w.Omega) * db;
			w.Angle = std::fmod(w.Angle + w.Omega * dt, 2 * Pi);
		}

		// --- move the body
		V3 a = F * (1 / P.Mass); Accel = Rot.Inv(a + V3{0, 0, G}); Vel += a * dt;
		V3 lo = Rot.Inv(Om), lt = Rot.Inv(T), h{lo.x * P.Inertia.x, lo.y * P.Inertia.y, lo.z * P.Inertia.z}, gy = Cross(lo, h);
		lo += V3{(lt.x - gy.x) / P.Inertia.x, (lt.y - gy.y) / P.Inertia.y, (lt.z - gy.z) / P.Inertia.z} * dt;
		Om = Rot.Rot(lo); Pos += Vel * dt; Rot.Spin(Om, dt);
	}
};
}
