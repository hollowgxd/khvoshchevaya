using UnrealBuildTool;
public class Khvosh : ModuleRules {
    public Khvosh(ReadOnlyTargetRules Target) : base(Target) {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        PublicDependencyModuleNames.AddRange(new[] {"Core", "CoreUObject", "Engine","InputCore"});
    }
}
