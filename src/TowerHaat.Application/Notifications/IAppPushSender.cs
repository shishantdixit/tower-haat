namespace TowerHaat.Application.Notifications;

public enum PushResult
{
    Sent,

    /// <summary>The push service says the device no longer exists (app uninstalled); delete it.</summary>
    Gone,

    Failed,
}

/// <summary>One notification for one phone; <see cref="Url"/> is the app screen to open when tapped.</summary>
public sealed record AppPushMessage(string Token, string Title, string Body, string Url, string Tag);

/// <summary>Sends notifications to phones with the KBK app (Expo push service, which reaches FCM and APNs).</summary>
public interface IAppPushSender
{
    /// <summary>One result per message, in order.</summary>
    Task<IReadOnlyList<PushResult>> SendAsync(IReadOnlyList<AppPushMessage> messages, CancellationToken cancellationToken);
}

public sealed class ExpoPushOptions
{
    public const string Section = "Push:Expo";

    /// <summary>Optional access token when "enhanced push security" is on in the Expo project. Secret.</summary>
    public string AccessToken { get; set; } = string.Empty;
}
