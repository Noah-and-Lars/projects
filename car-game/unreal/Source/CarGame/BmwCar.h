// The drivable BMW: keys -> CarSim -> the 16 car pieces, plus cameras, collisions, smoke, skid marks and dials.
#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/HUD.h"
#include "GameFramework/GameModeBase.h"
#include "CarSim.h"
#include "BmwCar.generated.h"

class UBoxComponent; class UCameraComponent; class UInstancedStaticMeshComponent; class UChildActorComponent; class UMaterialInstanceDynamic;

UCLASS()
class ABmwCar : public APawn
{
	GENERATED_BODY()
public:
	ABmwCar();
	virtual void BeginPlay() override;
	virtual void Tick(float Dt) override;
	virtual void EndPlay(const EEndPlayReason::Type Why) override;
	void PutAt(const FVector& Ground, float Yaw);

	CarSim::Car Sim;
	bool bHelp = true;
	int32 View = 0;
	float Fps = 60;

	UPROPERTY(VisibleAnywhere) TObjectPtr<UBoxComponent> Shell;     // hits walls
	UPROPERTY(VisibleAnywhere) TObjectPtr<UBoxComponent> Pusher;    // pushes loose things like cones
	UPROPERTY(VisibleAnywhere) TObjectPtr<UChildActorComponent> Model;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UInstancedStaticMeshComponent> Smoke;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UInstancedStaticMeshComponent> Skid;

private:
	void ReadKeys(float Dt);
	void Sharpen(); int32 SharpFor = 0;
	void AutoDrive(float Dt);
	void FeelGround();
	void MoveBody();
	void Pose();
	void MoveCamera(float Dt);
	void Effects(float Dt);
	FTransform BodyTransform() const;

	UPROPERTY() TObjectPtr<USceneComponent> Hub[4];
	UPROPERTY() TObjectPtr<USceneComponent> Roll[4];
	UPROPERTY() TObjectPtr<USceneComponent> Hand;
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> BrakeGlow;
	TArray<float> BrakeGlowRest;
	FVector HubRest[4]; FQuat HandRest = FQuat::Identity;
	FVector StartPos = FVector::ZeroVector; float StartYaw = 0;

	struct FPuff { FVector P, V; float Age = 9, Life = 1, Size = 1, Spin = 0, Dark = 0; };
	TArray<FPuff> Puffs; int32 NextPuff = 0; float PuffDebt[4] = {};
	FVector SkidLast[4]; bool bSkidding[4] = {}; int32 NextSkid = 0;
	FRotator CamRot = FRotator::ZeroRotator; float LookYaw = 0, LookPitch = 0, LookIdle = 9; FVector CamPush = FVector::ZeroVector, CamSoft = FVector::ZeroVector; float AvgDt = 1 / 60.f, Owed = 0;
	bool bReverse = false;
	FString Script; float ScriptT = 0; int32 Shot = 0; FString Log; float SlowFps = 999, SumDt = 0; int32 Frames = 0;
};

UCLASS()
class ACarHud : public AHUD
{
	GENERATED_BODY()
public:
	virtual void DrawHUD() override;
};

UCLASS()
class ACarGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	ACarGameMode();
};
