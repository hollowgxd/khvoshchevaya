using UnrealBuildTool;
public class KhvoshEditorTarget : TargetRules {
    public KhvoshEditorTarget(TargetInfo Target) : base(Target) {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("Khvosh");
    }
}
