#include "Office.h"
#include "Camera/CameraComponent.h"
#include "Components/InputComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "UObject/ConstructorHelpers.h"
AShiftWorker::AShiftWorker() {
 auto* Camera=CreateDefaultSubobject<UCameraComponent>(TEXT("Eyes"));
 Camera->SetupAttachment(GetRootComponent());
 Camera->SetRelativeLocation(FVector(0,0,60));
 Camera->bUsePawnControlRotation=true;
 auto* Body=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("OtherPlayer"));
 Body->SetupAttachment(GetRootComponent());
 static ConstructorHelpers::FObjectFinder<UStaticMesh> Model(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
 Body->SetStaticMesh(Model.Object);
 Body->SetRelativeScale3D(FVector(.55,.55,1.7));
 Body->SetOwnerNoSee(true);
 Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
 bReplicates=true;
}
void AShiftWorker::SetupPlayerInputComponent(UInputComponent* Input) {
 Super::SetupPlayerInputComponent(Input);
 Input->BindAxis("Forward",this,&AShiftWorker::Forward);
 Input->BindAxis("Strafe",this,&AShiftWorker::Strafe);
 Input->BindAxis("Turn",this,&APawn::AddControllerYawInput);
 Input->BindAxis("Look",this,&APawn::AddControllerPitchInput);
}
void AShiftWorker::Forward(float V){AddMovementInput(GetActorForwardVector(),V);}
void AShiftWorker::Strafe(float V){AddMovementInput(GetActorRightVector(),V);}
AOfficeMode::AOfficeMode(){DefaultPawnClass=AShiftWorker::StaticClass();}

#include "Kismet/GameplayStatics.h"
#include "Misc/ConfigCacheIni.h"
static FString ShiftRelease(){ FString V; GConfig->GetString(TEXT("/Script/EngineSettings.GeneralProjectSettings"),TEXT("ProjectVersion"),V,GGameIni); return V; }
// Build both targets with the same ProjectVersion; change it for content-only patches too.
FString UKhvoshLocalPlayer::GetGameLoginOptions() const {
 return Super::GetGameLoginOptions()+TEXT("?ShiftRelease=")+ShiftRelease();
}
void AOfficeMode::PreLogin(const FString& Options,const FString& Address,const FUniqueNetIdRepl& UniqueId,FString& ErrorMessage) {
 Super::PreLogin(Options,Address,UniqueId,ErrorMessage);
 if(ErrorMessage.IsEmpty() && (ShiftRelease().IsEmpty() || UGameplayStatics::ParseOption(Options,TEXT("ShiftRelease"))!=ShiftRelease()))
  ErrorMessage=TEXT("Client release mismatch. Restart Khvosh Launcher to update.");
}
