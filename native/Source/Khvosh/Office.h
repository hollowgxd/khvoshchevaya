#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "Engine/LocalPlayer.h"
#include "Office.generated.h"

UCLASS()
class AShiftWorker : public ACharacter {
 GENERATED_BODY()
public:
 AShiftWorker();
 virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
private:
 void Forward(float Axis);
 void Strafe(float Axis);
};

UCLASS()
class AOfficeMode : public AGameModeBase {
 GENERATED_BODY()
public:
 AOfficeMode();
 virtual void PreLogin(const FString& Options,const FString& Address,const FUniqueNetIdRepl& UniqueId,FString& ErrorMessage) override;
};

UCLASS()
class UKhvoshLocalPlayer : public ULocalPlayer {
 GENERATED_BODY()
public:
 virtual FString GetGameLoginOptions() const override;
};
