namespace TowerHaat.Api.Public;

/// <summary>
/// Lets https://…/k/{id} links open the installed app directly (Android App Links, iOS Universal
/// Links). Without these values the link opens the kitchen's web page, which offers the app.
/// </summary>
public sealed class AppLinksOptions
{
    public const string Section = "AppLinks";

    public string AndroidPackage { get; set; } = "com.kbk.khanabanaokamao";

    /// <summary>SHA-256 fingerprints of the Android signing certificate (from `eas credentials`).</summary>
    public List<string> AndroidSha256Fingerprints { get; set; } = [];

    /// <summary>Apple developer team id; with the bundle id it names the iPhone app.</summary>
    public string AppleTeamId { get; set; } = string.Empty;

    public string IosBundleId { get; set; } = "com.kbk.khanabanaokamao";

    /// <summary>Store pages, shown on the kitchen page once the app is listed.</summary>
    public string PlayStoreUrl { get; set; } = string.Empty;

    public string AppStoreUrl { get; set; } = string.Empty;
}
