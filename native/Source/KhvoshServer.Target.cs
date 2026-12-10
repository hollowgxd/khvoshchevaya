using UnrealBuildTool;
public class KhvoshServerTarget : TargetRules {
    public KhvoshServerTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Server;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("Khvosh");
    }
}
