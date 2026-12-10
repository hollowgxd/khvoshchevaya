using UnrealBuildTool;
public class KhvoshTarget : TargetRules {
    public KhvoshTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("Khvosh");
    }
}
