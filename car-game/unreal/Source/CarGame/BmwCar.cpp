#include "BmwCar.h"
#include "Camera/CameraComponent.h"
#include "CanvasItem.h"
#include "Components/BoxComponent.h"
#include "Components/ChildActorComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "UnrealClient.h"
#include "Engine/GameViewportClient.h"
#include "HAL/IConsoleManager.h"
#include "EngineUtils.h"
#include "UObject/ConstructorHelpers.h"

using CarSim::V3;
static FVector ToUe(const V3& v) { return FVector(v.x, v.y, v.z) * 100; }
static FVector DirUe(const V3& v) { return FVector(v.x, v.y, v.z); }
static V3 FromUe(const FVector& v) { return {v.X * .01, v.Y * .01, v.Z * .01}; }
static V3 DirSim(const FVector& v) { return {v.X, v.Y, v.Z}; }
static FQuat QuatUe(const CarSim::Quat& q) { return FQuat(q.x, q.y, q.z, q.w); }
static const float BoxZ = 76;          // middle of the collision box above the ground, cm
static const int32 MaxPuffs = 260, MaxSkid = 4000;

ABmwCar::ABmwCar()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.TickGroup = TG_PrePhysics;
	Shell = CreateDefaultSubobject<UBoxComponent>("Shell"); RootComponent = Shell;
	Shell->SetBoxExtent(FVector(236, 91, 46));
	Shell->SetCollisionEnabled(ECollisionEnabled::QueryOnly); Shell->SetCollisionObjectType(ECC_Vehicle);
	Shell->SetCollisionResponseToAllChannels(ECR_Ignore); Shell->SetCollisionResponseToChannel(ECC_WorldStatic, ECR_Block); Shell->SetCollisionResponseToChannel(ECC_WorldDynamic, ECR_Block); Shell->SetCollisionResponseToChannel(ECC_Vehicle, ECR_Block);
	Pusher = CreateDefaultSubobject<UBoxComponent>("Pusher"); Pusher->SetupAttachment(Shell);
	Pusher->SetBoxExtent(FVector(238, 93, 56)); Pusher->SetRelativeLocation(FVector(0, 0, -8));
	Pusher->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics); Pusher->SetCollisionObjectType(ECC_Vehicle);
	Pusher->SetCollisionResponseToAllChannels(ECR_Ignore); Pusher->SetCollisionResponseToChannel(ECC_PhysicsBody, ECR_Block);
	Model = CreateDefaultSubobject<UChildActorComponent>("Model"); Model->SetupAttachment(Shell); Model->SetRelativeLocation(FVector(0, 0, -BoxZ));
	static ConstructorHelpers::FClassFinder<AActor> Bmw(TEXT("/Game/BMW/BP_BMW")); if (Bmw.Succeeded()) Model->SetChildActorClass(Bmw.Class);
	Camera = CreateDefaultSubobject<UCameraComponent>("Camera"); Camera->SetupAttachment(Shell); Camera->SetUsingAbsoluteLocation(true); Camera->SetUsingAbsoluteRotation(true);
	Camera->PostProcessSettings.bOverride_MotionBlurAmount = true; Camera->PostProcessSettings.MotionBlurAmount = 0;   // it smeared the spinning wheels
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Plane(TEXT("/Engine/BasicShapes/Plane.Plane"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> SmokeMat(TEXT("/Game/Drive/M_Smoke.M_Smoke")), SkidMat(TEXT("/Game/Drive/M_SkidMark.M_SkidMark"));
	auto Cards = [&](const TCHAR* Name, UMaterialInterface* Mat, int32 Data)
	{
		UInstancedStaticMeshComponent* c = CreateDefaultSubobject<UInstancedStaticMeshComponent>(Name); c->SetupAttachment(Shell);
		c->SetUsingAbsoluteLocation(true); c->SetUsingAbsoluteRotation(true); c->SetUsingAbsoluteScale(true); c->SetStaticMesh(Plane.Object); if (Mat) c->SetMaterial(0, Mat);
		c->SetCollisionEnabled(ECollisionEnabled::NoCollision); c->SetCastShadow(false); c->NumCustomDataFloats = Data; c->bAffectDistanceFieldLighting = false; c->SetVisibleInRayTracing(false); return c;
	};
	Smoke = Cards(TEXT("Smoke"), SmokeMat.Object, 3); Skid = Cards(TEXT("Skid"), SkidMat.Object, 1); Smoke->SetTranslucentSortPriority(20); Skid->SetTranslucentSortPriority(-20);   // smoke in front of the car's glass, marks under everything
	AutoPossessPlayer = EAutoReceiveInput::Player0;
}

FTransform ABmwCar::BodyTransform() const
{
	FQuat q = QuatUe(Sim.Rot); return FTransform(q, ToUe(Sim.Pos) + q.RotateVector(FVector(-Sim.CgX() * 100, 0, BoxZ - Sim.P.CgHeight * 100)));
}

void ABmwCar::PutAt(const FVector& Ground, float Yaw)
{
	FQuat q(FRotator(0, Yaw, 0)); CarSim::Quat s; s.x = q.X; s.y = q.Y; s.z = q.Z; s.w = q.W; Sim.Place(FromUe(Ground), s); bReverse = false;
	SetActorTransform(BodyTransform(), false, nullptr, ETeleportType::TeleportPhysics); CamRot = FRotator(-8, Yaw, 0);
	for (bool& b : bSkidding) b = false;
}

void ABmwCar::BeginPlay()
{
	Super::BeginPlay();
	StartPos = GetActorLocation(); StartPos.Z = 0; StartYaw = GetActorRotation().Yaw;
	FHitResult h; FCollisionQueryParams q; q.AddIgnoredActor(this);
	if (GetWorld()->LineTraceSingleByChannel(h, StartPos + FVector(0, 0, 500), StartPos - FVector(0, 0, 5000), ECC_WorldStatic, q)) StartPos = h.ImpactPoint;
	if (AActor* car = Model->GetChildActor())
	{
		TArray<USceneComponent*> all; car->GetComponents(all); const TCHAR* n[4] = {TEXT("FL"), TEXT("FR"), TEXT("RL"), TEXT("RR")};
		for (USceneComponent* c : all)
		{
			const FString name = c->GetName();
			for (int32 i = 0; i < 4; i++) { if (name == FString("Hub_") + n[i]) { Hub[i] = c; HubRest[i] = c->GetRelativeLocation(); } if (name == FString("Wheel_") + n[i]) Roll[i] = c; }
			if (name == "SteeringWheel") { Hand = c; HandRest = c->GetRelativeRotation().Quaternion(); }
			if (UStaticMeshComponent* m = Cast<UStaticMeshComponent>(c))
			{
				m->SetCollisionEnabled(ECollisionEnabled::NoCollision);
				if (name == "Body") for (int32 i = 0; i < m->GetNumMaterials(); i++) if (UMaterialInterface* mat = m->GetMaterial(i)) if (mat->GetName() == "M_TailTube" || mat->GetName() == "M_TailBar")
				{ UMaterialInstanceDynamic* d = m->CreateDynamicMaterialInstance(i, mat); float g = 1; mat->GetScalarParameterValue(FName("Glow"), g); BrakeGlow.Add(d); BrakeGlowRest.Add(g); }
			}
		}
	}
	UE_LOG(LogTemp, Display, TEXT("BMW: hubs %d%d%d%d hand %d brake lights %d"), Hub[0] != nullptr, Hub[1] != nullptr, Hub[2] != nullptr, Hub[3] != nullptr, Hand != nullptr, BrakeGlow.Num());
	Puffs.SetNum(MaxPuffs);
	TArray<FTransform> none; none.Init(FTransform(FQuat::Identity, FVector(0, 0, -100000), FVector(.001)), MaxPuffs); Smoke->AddInstances(none, false, true);
	PutAt(StartPos, StartYaw);
	FParse::Value(FCommandLine::Get(), TEXT("AutoDrive="), Script);
	if (Script.Len()) Log = TEXT("t,x,y,kmh,rpm,gear,slide_deg,steer,throttle,ax_g,ay_g,rear_slip,fps,keys,view,cam_cm\n");
}

void ABmwCar::ReadKeys(float Dt)
{
	APlayerController* pc = Cast<APlayerController>(GetController()); if (!pc) return;
	auto down = [pc](FKey a, FKey b) { return pc->IsInputKeyDown(a) || pc->IsInputKeyDown(b); }; auto hit = [pc](FKey a, FKey b) { return pc->WasInputKeyJustPressed(a) || pc->WasInputKeyJustPressed(b); };
	float gas = FMath::Max(down(EKeys::W, EKeys::Up) ? 1.f : 0.f, pc->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis)), stop = FMath::Max(down(EKeys::S, EKeys::Down) ? 1.f : 0.f, pc->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis));
	float stick = pc->GetInputAnalogKeyState(EKeys::Gamepad_LeftX); stick = FMath::Abs(stick) < .12f ? 0 : stick;
	Sim.In.Steer = FMath::Clamp((down(EKeys::D, EKeys::Right) ? 1.f : 0.f) - (down(EKeys::A, EKeys::Left) ? 1.f : 0.f) + stick, -1.f, 1.f);
	const double v = Sim.Speed();
	if (!bReverse && stop > .1f && gas < .1f && v < .8 && v > -3) { bReverse = true; Sim.GearNow = Sim.GearNext = -1; }
	else if (bReverse && gas > .1f && v > -.8) { bReverse = false; Sim.GearNow = Sim.GearNext = 1; }
	Sim.In.Throttle = bReverse ? stop : gas; Sim.In.Brake = bReverse ? gas : stop;
	Sim.In.Hand = down(EKeys::SpaceBar, EKeys::Gamepad_FaceButton_Bottom);
	Sim.In.Clutch = down(EKeys::LeftShift, EKeys::RightShift) || pc->IsInputKeyDown(EKeys::Gamepad_LeftShoulder);
	if (!bReverse) { if (hit(EKeys::E, EKeys::Gamepad_FaceButton_Right)) { Sim.In.Manual = Sim.In.Up = true; } if (hit(EKeys::Q, EKeys::Gamepad_FaceButton_Left)) { Sim.In.Manual = Sim.In.Down = true; } }
	if (hit(EKeys::G, EKeys::Gamepad_DPad_Up)) Sim.In.Manual = !Sim.In.Manual;
	if (hit(EKeys::T, EKeys::Gamepad_DPad_Down)) Sim.In.Drift = !Sim.In.Drift;
	if (hit(EKeys::C, EKeys::Gamepad_FaceButton_Top)) View = (View + 1) % 4;
	if (pc->WasInputKeyJustPressed(EKeys::H)) bHelp = !bHelp;
	if (pc->WasInputKeyJustPressed(EKeys::BackSpace)) PutAt(StartPos, StartYaw);
	if (pc->WasInputKeyJustPressed(EKeys::R)) { FVector p = GetActorLocation(); FHitResult h; FCollisionQueryParams q; q.AddIgnoredActor(this); q.AddIgnoredActor(Model->GetChildActor()); if (GetWorld()->LineTraceSingleByChannel(h, p + FVector(0, 0, 300), p - FVector(0, 0, 3000), ECC_WorldStatic, q)) p = h.ImpactPoint; else p = StartPos; PutAt(p, GetActorRotation().Yaw); }
	if (pc->WasInputKeyJustPressed(EKeys::Escape) && !GetWorld()->IsPlayInEditor()) UKismetSystemLibrary::QuitGame(this, pc, EQuitPreference::Quit, false);
	float mx = 0, my = 0; pc->GetInputMouseDelta(mx, my); mx += pc->GetInputAnalogKeyState(EKeys::Gamepad_RightX) * 60 * Dt; if (FMath::Abs(mx) + FMath::Abs(my) > .02f) LookIdle = 0; else LookIdle += Dt;
	LookYaw = FMath::Clamp(LookYaw + mx * 2.2f, -175.f, 175.f); LookPitch = FMath::Clamp(LookPitch + my * 1.6f, -35.f, 30.f);
	if (LookIdle > 1.6f) { LookYaw = FMath::FInterpTo(LookYaw, 0, Dt, 3); LookPitch = FMath::FInterpTo(LookPitch, 0, Dt, 3); }
}

void ABmwCar::FeelGround()
{
	FCollisionQueryParams q(SCENE_QUERY_STAT(Wheel), false, this); q.AddIgnoredActor(Model->GetChildActor()); FQuat r = QuatUe(Sim.Rot);
	for (int32 i = 0; i < 4; i++)
	{
		FVector p = ToUe(Sim.Pos) + r.RotateVector(ToUe(Sim.Hub(i))), up = r.GetUpVector(); FHitResult h;
		Sim.Gnd[i].Hit = GetWorld()->LineTraceSingleByChannel(h, p + up * 45, p - up * 110, ECC_WorldStatic, q); if (Sim.Gnd[i].Hit) { Sim.Gnd[i].P = FromUe(h.ImpactPoint); Sim.Gnd[i].N = DirSim(h.ImpactNormal); }
	}
}

void ABmwCar::MoveBody()
{
	FTransform t = BodyTransform(); FHitResult h; SetActorLocationAndRotation(t.GetLocation(), t.GetRotation(), true, &h);
	if (h.bBlockingHit)
	{
		// hit something solid: bounce a little, scrape, turn, and never sink into it
		V3 n = DirSim(h.bStartPenetrating ? h.Normal : h.ImpactNormal), r = FromUe(h.bStartPenetrating ? GetActorLocation() - h.Normal * 90 : FVector(h.ImpactPoint)) - Sim.Pos, v = Sim.Vel + Cross(Sim.Om, r); double vn = Dot(v, n);
		auto feel = [&](const V3& d) { V3 c = Sim.Rot.Inv(Cross(r, d)); return 1 / Sim.P.Mass + c.x * c.x / Sim.P.Inertia.x + c.y * c.y / Sim.P.Inertia.y + c.z * c.z / Sim.P.Inertia.z; };
		auto kick = [&](const V3& j) { Sim.Vel += j * (1 / Sim.P.Mass); V3 c = Sim.Rot.Inv(Cross(r, j)); Sim.Om += Sim.Rot.Rot({c.x / Sim.P.Inertia.x, c.y / Sim.P.Inertia.y, c.z / Sim.P.Inertia.z}); };
		if (vn < 0) { double j = -1.18 * vn / feel(n); kick(n * j); V3 s = v - n * vn; double sl = Len(s); if (sl > .05) { V3 d = s * (1 / sl); kick(d * -std::min(.35 * j, sl / feel(d))); } }
		FVector p = GetActorLocation() + h.Normal * (h.bStartPenetrating ? h.PenetrationDepth + .5f : .2f); SetActorLocation(p, false);
		Sim.Pos = FromUe(p - QuatUe(Sim.Rot).RotateVector(FVector(-Sim.CgX() * 100, 0, BoxZ - Sim.P.CgHeight * 100)));
	}
	if (Sim.Pos.z < -60) PutAt(StartPos, StartYaw);
}

void ABmwCar::Pose()
{
	for (int32 i = 0; i < 4; i++)
	{
		if (Hub[i]) Hub[i]->SetRelativeLocationAndRotation(HubRest[i] + FVector(0, 0, FMath::Clamp(Sim.W[i].Comp, -.075, .085) * 100), FRotator(0, i < 2 ? FMath::RadiansToDegrees(Sim.Steer) : 0, 0));
		if (Roll[i]) Roll[i]->SetRelativeRotation(FQuat(FVector(0, 1, 0), Sim.W[i].Angle));
	}
	if (Hand) Hand->SetRelativeRotation(HandRest * FQuat(FVector(0, 0, 1), Sim.Steer * 12));
	for (int32 i = 0; i < BrakeGlow.Num(); i++) BrakeGlow[i]->SetScalarParameterValue("Glow", BrakeGlowRest[i] * (Sim.Brk > .05 || (Sim.In.Hand && !bReverse) ? 4.5f : 1.f));
}

void ABmwCar::MoveCamera(float Dt)
{
	FTransform t = GetActorTransform(); FVector o = t.GetLocation() - t.GetUnitAxis(EAxis::Z) * BoxZ; auto at = [&](float x, float y, float z) { return o + t.TransformVectorNoScale(FVector(x, y, z)); };
	float kmh = Sim.Speed() * 3.6f; FVector push(-Sim.Accel.x, -Sim.Accel.y, 0);
	// two soft steps, so gear changes and hard braking never make the camera lurch
	float soft = 1 - FMath::Exp(-Dt * 2.2f); CamSoft += (push.GetClampedToMaxSize(12) - CamSoft) * soft; CamPush += (CamSoft - CamPush) * soft;
	Camera->PostProcessSettings.bOverride_AutoExposureBias = View == 3; Camera->PostProcessSettings.AutoExposureBias = 1.7f;   // eyes get used to the darker cabin
	if (View == 4) { Camera->SetWorldLocationAndRotation(o + FVector(-2600, -300, 5200), FRotator(-63, 6, 0)); Camera->SetFieldOfView(80); return; }   // tests only
	if (View == 5) { Camera->SetWorldLocationAndRotation(at(-205, 250, 48), (at(-142, 80, 34) - at(-205, 250, 48)).Rotation()); Camera->SetFieldOfView(48); return; }   // tests only: rear wheel
	if (View >= 2)
	{
		FVector p = View == 2 ? at(62, 0, 108) : at(-34 + CamPush.X * .25f, -40.5f + CamPush.Y * .25f, 113); FRotator look(LookPitch - (View == 2 ? 3 : 4), LookYaw, 0);
		Camera->SetWorldLocationAndRotation(p, t.GetRotation() * look.Quaternion()); Camera->SetFieldOfView(View == 2 ? 84 : 78); return;
	}
	FVector vel = DirUe(Sim.Vel); float yaw = t.Rotator().Yaw, go = yaw;
	if (Sim.Speed() > 4) { float d = FMath::FindDeltaAngleDegrees(yaw, vel.Rotation().Yaw); go = yaw + FMath::Clamp(d, -75.f, 75.f) * .62f * FMath::Clamp((kmh - 14) / 25, 0.f, 1.f); }
	float a = 1 - FMath::Exp(-Dt * 6.5f); CamRot.Yaw += FMath::FindDeltaAngleDegrees(CamRot.Yaw, go) * a; float slope = t.Rotator().Pitch; CamRot.Pitch += (-7.5f + slope * .7f - CamRot.Pitch) * (1 - FMath::Exp(-Dt * 4));
	FRotator r(CamRot.Pitch + LookPitch, CamRot.Yaw + LookYaw + (bReverse && LookIdle > 1.6f && kmh < -6 ? 0 : 0), 0); float dist = (View == 0 ? 560 : 430) - CamPush.X * 1.4f + FMath::Clamp(kmh, 0.f, 300.f) * .10f;
	FVector aim = o + FVector(0, 0, View == 0 ? 112 : 98), pos = aim - r.Vector() * dist + FVector(0, 0, View == 0 ? 38 : 22); if (pos.Z < o.Z + 25) pos.Z = o.Z + 25;
	Camera->SetWorldLocationAndRotation(pos, r); Camera->SetFieldOfView(FMath::Lerp(70.f, 84.f, FMath::Clamp(kmh / 280, 0.f, 1.f)));
}

void ABmwCar::Effects(float Dt)
{
	FVector eye = Camera->GetComponentLocation();
	for (int32 i = 0; i < 4; i++)
	{
		const CarSim::Wheel& w = Sim.W[i]; float burn = w.Contact ? FMath::Clamp((w.SlideSpeed - 2.2) / 6, 0., 1.) * FMath::Clamp((w.Slip - 1.35) / 1.2, 0., 1.) * FMath::Clamp(w.Load / 3500, 0., 1.4) : 0; FVector p = ToUe(w.Point);
		PuffDebt[i] = FMath::Min(PuffDebt[i] + burn * 80 * Dt, 4.f); FVector road = DirUe(Sim.Vel) * 100;
		while (PuffDebt[i] >= 1)
		{
			PuffDebt[i] -= 1; FPuff& f = Puffs[NextPuff]; NextPuff = (NextPuff + 1) % MaxPuffs; f.Age = 0; f.Life = FMath::FRandRange(1.5f, 2.9f); f.Size = FMath::FRandRange(38.f, 62.f); f.Spin = FMath::FRandRange(0.f, 360.f); f.Dark = FMath::Clamp(burn, .25f, 1.f);
			f.P = p - road * FMath::FRand() * Dt + FMath::VRand() * 14 + FVector(0, 0, 18); f.V = road * .22f - GetActorForwardVector() * FMath::Clamp(w.Omega * Sim.P.Radius - Sim.Speed(), 0., 12.) * 22 + FMath::VRand() * 55 + FVector(0, 0, 45);
		}
		bool mark = w.Contact && w.Slip > 1.25 && w.SlideSpeed > 1.2; FVector n = DirUe(Sim.Gnd[i].N);
		if (mark && bSkidding[i])
		{
			FVector d = p - SkidLast[i]; float l = d.Size();
			if (l > 22)
			{
				if (l < 500)
				{
					FTransform t(FRotationMatrix::MakeFromXZ(d, n).ToQuat(), (p + SkidLast[i]) * .5f + n * .6f, FVector((l + 3) * .01f, .235f, 1)); int32 k = NextSkid; NextSkid = (NextSkid + 1) % MaxSkid;
					if (k >= Skid->GetInstanceCount()) k = Skid->AddInstance(t, true); else Skid->UpdateInstanceTransform(k, t, true, false, true); Skid->SetCustomDataValue(k, 0, FMath::Clamp(.25f + .55f * (w.Slip - 1.2f), .2f, .85f), true);
				}
				SkidLast[i] = p;
			}
		}
		else if (mark) SkidLast[i] = p;
		bSkidding[i] = mark;
	}
	TArray<FTransform> t; t.SetNum(MaxPuffs); FTransform gone(FQuat::Identity, FVector(0, 0, -100000), FVector(.001));
	for (int32 i = 0; i < MaxPuffs; i++)
	{
		FPuff& f = Puffs[i]; f.Age += Dt; if (f.Age >= f.Life) { t[i] = gone; continue; }
		float k = f.Age / f.Life; f.V = f.V * FMath::Exp(-Dt * 1.5f) + FVector(9, 5, 14) * Dt; f.P += f.V * Dt; float s = f.Size + 420 * FMath::Pow(k, .6f); f.P.Z = FMath::Max(f.P.Z, s * .22f);
		FVector z = (eye - f.P).GetSafeNormal(); FQuat q = FRotationMatrix::MakeFromZX(z, FVector::UpVector).ToQuat() * FQuat(FVector(0, 0, 1), FMath::DegreesToRadians(f.Spin + k * 40)); t[i] = FTransform(q, f.P, FVector(s * .01f));
		float near = FMath::Clamp((FVector::Dist(eye, f.P) - 160) / 420, 0.f, 1.f), al = f.Dark * FMath::Clamp(k * 9, 0.f, 1.f) * FMath::Pow(1 - k, 1.5f) * near;
		Smoke->SetCustomDataValue(i, 0, FMath::Min(al * 1.15f, .92f), false); Smoke->SetCustomDataValue(i, 1, float(i % 4), false);
	}
	Smoke->BatchUpdateInstancesTransforms(0, t, true, true, true);
}

// Unreal draws small and guesses the rest, which turned everything that moves into blocks. Draw larger than the window instead,
// and pay for it with softer indirect light and shadows. Bigger windows need less of it.
void ABmwCar::Sharpen()
{
	FVector2D z(0, 0); if (GEngine->GameViewport) GEngine->GameViewport->GetViewportSize(z); if (z.Y < 100 || int32(z.Y) == SharpFor) return; SharpFor = int32(z.Y);
	int32 sp = FMath::RoundToInt(FMath::Clamp(100 * FMath::Sqrt(4.4e6 / (z.X * z.Y)), 80., 150.));
	for (const FString& c : {FString::Printf(TEXT("r.ScreenPercentage %d"), sp), FString("r.AntiAliasingMethod 2"), FString("sg.GlobalIlluminationQuality 2"), FString("sg.ReflectionQuality 2"), FString("sg.ShadowQuality 2")}) UKismetSystemLibrary::ExecuteConsoleCommand(this, c);
}

void ABmwCar::EndPlay(const EEndPlayReason::Type Why)
{
	for (const TCHAR* c : {TEXT("r.ScreenPercentage 0"), TEXT("r.AntiAliasingMethod 4"), TEXT("sg.GlobalIlluminationQuality 3"), TEXT("sg.ReflectionQuality 3"), TEXT("sg.ShadowQuality 3")}) UKismetSystemLibrary::ExecuteConsoleCommand(this, c);   // leave the editor as it was
	Super::EndPlay(Why);
}

void ABmwCar::Tick(float Dt)
{
	if (!FParse::Param(FCommandLine::Get(), TEXT("nosharp"))) Sharpen();
	Super::Tick(Dt); Dt = FMath::Clamp(Dt, .0005f, .1f); Fps += (1 / Dt - Fps) * .05f;
	if (Script.Len()) AutoDrive(Dt); else ReadKeys(Dt);
	// pictures never arrive perfectly evenly: move the car by the average time, and pay the difference back slowly
	AvgDt += (Dt - AvgDt) * .08f; Owed += Dt; float use = FMath::Clamp(AvgDt + (Owed - AvgDt) * .12f, Dt * .4f, FMath::Max(Dt * 1.6f, .001f)); if (Dt > .05f) use = AvgDt = Dt; Owed = FMath::Clamp(Owed - use, -.05f, .05f); Dt = use;
	FeelGround(); int32 n = FMath::CeilToInt(Dt / .001f); for (int32 i = 0; i < n; i++) Sim.Step(double(Dt) / n);
	MoveBody(); Pose(); MoveCamera(Dt); Effects(Dt);
}

// -AutoDrive=test : drives by itself, writes a log and takes pictures, so the game can be checked without hands
void ABmwCar::AutoDrive(float Dt)
{
	ScriptT += Dt; float t = ScriptT - 4; if (t < 0) { Sim.In = CarSim::Input(); Sim.In.Brake = 1; return; }
	CarSim::Input& in = Sim.In; bool d = in.Drift, m = in.Manual; in = CarSim::Input(); in.Drift = d; in.Manual = m; double beta = -std::atan2(Sim.Rot.Inv(Sim.Vel).y, std::max(1., Sim.Speed())) * 57.3; float kmh = Sim.Speed() * 3.6;
	auto pic = [&](int32 k, float when, int32 view) { if (t > when - .6f && Shot <= k) View = view; if (Shot == k && t > when) { FScreenshotRequest::RequestScreenshot(FPaths::ProjectSavedDir() / FString::Printf(TEXT("AutoDrive/%s_%d.png"), *Script, k), true, false); Shot++; } };
	float end = 30;
	if (Script == "sprint") { bHelp = false; in.Throttle = t < 11; in.Brake = t >= 11; pic(0, 1.f, 0); pic(1, 3.f, 3); pic(2, 6, 2); pic(3, 9.5f, 0); pic(4, 11.7f, 1); end = 17; }
	else if (Script == "drift")
	{
		in.Drift = in.Manual = true; if (t < 1.6f) { in.Clutch = true; in.Throttle = 1; } else if (t < 3.2f) { in.Throttle = 1; if (Sim.GearNext == 1 && t > 2.2f) in.Up = true; }
		else if (t < 3.9f) { in.Steer = 1; in.Clutch = t > 3.45f; in.Throttle = 1; } else { beta = -beta; beta = -beta; in.Steer = beta > 38 ? -1 : beta < 24 ? 1 : 0; in.Throttle = beta > 45 ? 0 : 1; }
		pic(0, 1.3f, 0); pic(1, 2.3f, 1); pic(2, 6, 0); pic(3, 10, 4); pic(4, 12, 3); pic(5, 15, 1); end = 18;
	}
	else if (Script == "crash") { if (Shot == 0 && t < .05f) PutAt(FVector(4500, -2600, 0), -40); in.Throttle = t < 5.5f; pic(0, 3.5f, 0); pic(1, 5, 0); pic(2, 8, 0); end = 9; }
	else if (Script == "brake") { bHelp = false; in.Throttle = t < 9; in.Brake = t >= 9; pic(0, 8.5f, 0); pic(1, 10, 0); end = 13; }
	else if (Script == "wheel") { bHelp = false; in.Throttle = 1; pic(0, 2.2f, 5); pic(1, 4.5f, 5); pic(2, 9, 5); pic(3, 10, 0); end = 10.5f; }
	else if (Script == "cones") { if (Shot == 0 && t < .05f) PutAt(FVector(8500, -3040, 0), 0); in.Throttle = kmh < 80; pic(0, 3.4f, 0); pic(1, 5, 0); pic(2, 7, 2); end = 8; }
	else if (Script == "keys")
	{
		// presses the real keys, so the whole way from keyboard to wheels is tested
		struct FK { float T; FKey K; bool Down; }; static const FK L[] = {{.2f, EKeys::W, true}, {2.5f, EKeys::D, true}, {3.f, EKeys::D, false}, {3.2f, EKeys::LeftShift, true}, {3.8f, EKeys::LeftShift, false}, {4.5f, EKeys::E, true}, {4.6f, EKeys::E, false}, {5.f, EKeys::T, true}, {5.1f, EKeys::T, false}, {5.5f, EKeys::C, true}, {5.6f, EKeys::C, false}, {6.f, EKeys::W, false}, {6.1f, EKeys::S, true}, {12.f, EKeys::S, false}, {12.2f, EKeys::W, true}, {13.5f, EKeys::SpaceBar, true}, {14.f, EKeys::SpaceBar, false}, {14.2f, EKeys::BackSpace, true}, {14.3f, EKeys::BackSpace, false}, {14.4f, EKeys::W, false}};
		static int32 Next = 0; APlayerController* pc = Cast<APlayerController>(GetController()); while (pc && Next < UE_ARRAY_COUNT(L) && t > L[Next].T) { pc->InputKey(FInputKeyEventArgs::CreateSimulated(L[Next].K, L[Next].Down ? IE_Pressed : IE_Released, L[Next].Down ? 1.f : 0.f)); Next++; }
		in.Drift = d; in.Manual = m; ReadKeys(Dt); pic(0, 5.3f, View); pic(1, 11.5f, View); end = 15.5f;
	}
	SumDt += Dt; Frames++; if (t > 1) SlowFps = FMath::Min(SlowFps, 1 / Dt);
	Log += FString::Printf(TEXT("%.3f,%.2f,%.2f,%.1f,%.0f,%d,%.1f,%.3f,%.2f,%.2f,%.2f,%.2f,%.0f,%d,%d,%.1f\n"), t, Sim.Pos.x, Sim.Pos.y, kmh, Sim.Rpm(), Sim.GearNow, beta, Sim.Steer, Sim.Thr, Sim.Accel.x / 9.81, Sim.Accel.y / 9.81, Sim.W[2].Slip, 1 / Dt, int32(Sim.In.Clutch) + 2 * int32(Sim.In.Hand) + 4 * int32(Sim.In.Drift) + 8 * int32(Sim.In.Manual), View, FVector::DotProduct(GetActorLocation() - Camera->GetComponentLocation(), GetActorForwardVector()));
	static bool told = false; if (!told && t > 1 && GEngine->GameViewport) { told = true; FVector2D z; GEngine->GameViewport->GetViewportSize(z); const IConsoleVariable* sp = IConsoleManager::Get().FindConsoleVariable(TEXT("r.ScreenPercentage")); Log += FString::Printf(TEXT("# picture %.0fx%.0f, screen percentage setting %s\n"), z.X, z.Y, *sp->GetString()); }
	if (t > end) { int32 fell = 0, all = 0; for (TActorIterator<AStaticMeshActor> i(GetWorld()); i; ++i) if (i->GetStaticMeshComponent()->IsSimulatingPhysics()) { all++; if (i->GetActorUpVector().Z < .8f) fell++; } Log += FString::Printf(TEXT("# cones lying down: %d of %d\n"), fell, all); Log += FString::Printf(TEXT("# average %.1f pictures/s, slowest single %.1f\n"), Frames / SumDt, SlowFps); FFileHelper::SaveStringToFile(Log, *(FPaths::ProjectSavedDir() / FString::Printf(TEXT("AutoDrive/%s.csv"), *Script))); UKismetSystemLibrary::QuitGame(this, nullptr, EQuitPreference::Quit, false); Script.Empty(); }
}

void ACarHud::DrawHUD()
{
	Super::DrawHUD(); ABmwCar* c = Cast<ABmwCar>(GetOwningPawn()); if (!c || !Canvas) return;
	const CarSim::Car& s = c->Sim; const float k = Canvas->ClipY / 1080, X = Canvas->ClipX, Y = Canvas->ClipY; static UObject* Font = LoadObject<UObject>(nullptr, TEXT("/Engine/EngineFonts/Roboto.Roboto"));
	auto text = [&](const FString& t, float x, float y, int32 size, FLinearColor col, int32 align) { FCanvasTextItem i(FVector2D(x, y), FText::FromString(t), FSlateFontInfo(Font, FMath::Max(6, FMath::RoundToInt(size * k)), "Bold"), col); i.EnableShadow(FLinearColor(0, 0, 0, .6f)); if (align) { float w = 0, h = 0; Canvas->TextSize(GEngine->GetMediumFont(), t, w, h); } i.bCentreX = align == 1; Canvas->DrawItem(i); };
	auto box = [&](float x, float y, float w, float h, FLinearColor col) { FCanvasTileItem i(FVector2D(x, y), FVector2D(w, h), col); i.BlendMode = SE_BLEND_Translucent; Canvas->DrawItem(i); };
	float w = 420 * k, x = X - w - 60 * k, y = Y - 215 * k; box(x - 24 * k, y - 18 * k, w + 48 * k, 190 * k, FLinearColor(0, 0, 0, .42f));
	text(FString::Printf(TEXT("%d"), FMath::RoundToInt(FMath::Abs(s.Speed()) * 3.6)), x + 120 * k, y - 8 * k, 62, FLinearColor::White, 1); text("km/h", x + 215 * k, y + 52 * k, 17, FLinearColor(.75f, .75f, .75f), 0);
	FString g = s.GearNow < 0 ? FString("R") : s.GearNow == 0 ? FString("N") : FString::FromInt(s.GearNow); text(g, x + 345 * k, y - 8 * k, 62, s.In.Clutch ? FLinearColor(1, .75f, .1f) : FLinearColor::White, 1);
	float r = FMath::Clamp(s.Rpm() / 7500, 0., 1.); int32 bars = 40; for (int32 i = 0; i < bars; i++) { float f = (i + .5f) / bars; FLinearColor col = f > .93f ? FLinearColor(1, .05f, .03f) : f > .84f ? FLinearColor(1, .6f, .05f) : FLinearColor(.9f, .9f, .92f); if (f > r) col = FLinearColor(.25f, .25f, .27f, .7f); box(x + w * i / bars, y + 98 * k, w / bars - 3 * k, 22 * k, col); }
	text(FString::Printf(TEXT("%s   %s%s"), s.In.Drift ? TEXT("DRIFT") : TEXT("GRIP"), s.In.Manual ? TEXT("MANUAL") : TEXT("AUTOMATIC"), s.In.Clutch ? TEXT("   CLUTCH") : s.Esc != 0 || s.Tc < .9 ? TEXT("   HELPING") : TEXT("")), x, y + 134 * k, 17, s.In.Drift ? FLinearColor(1, .35f, .1f) : FLinearColor(.55f, .8f, 1), 0);
	if (c->bHelp)
	{
		const TCHAR* L[] = {TEXT("W / S   gas / brake and reverse"), TEXT("A / D   steer"), TEXT("Space   handbrake"), TEXT("Shift   clutch (hold, rev, let go = kick)"), TEXT("E / Q   gear up / down"), TEXT("G   automatic or manual"), TEXT("T   grip or drift mode"), TEXT("C   camera      Mouse   look"), TEXT("R   put upright      Backspace   to the start"), TEXT("H   hide this      Esc   quit")};
		box(36 * k, 36 * k, 510 * k, 352 * k, FLinearColor(0, 0, 0, .42f)); for (int32 i = 0; i < UE_ARRAY_COUNT(L); i++) text(L[i], 56 * k, (48 + i * 33) * k, 17, FLinearColor(.93f, .93f, .93f), 0);
	}
}

ACarGameMode::ACarGameMode() { DefaultPawnClass = nullptr; HUDClass = ACarHud::StaticClass(); }
