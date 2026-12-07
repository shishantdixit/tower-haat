using TowerHaat.Domain.Common;

namespace TowerHaat.Domain.Notifications;

/// <summary>
/// A phone with the KBK app that receives the user's notifications through the Expo push service.
/// The token belongs to the app install; signing in as someone else on the phone moves it.
/// </summary>
public class AppDevice : Entity
{
    private AppDevice()
    {
    }

    public AppDevice(Guid userId, string token, string platform, DateTime now)
    {
        Token = token;
        CreatedAt = now;
        Renew(userId, platform, now);
    }

    public Guid UserId { get; private set; }

    /// <summary>Expo push token, e.g. ExponentPushToken[xxxx].</summary>
    public string Token { get; private set; } = null!;

    /// <summary>"android" or "ios".</summary>
    public string Platform { get; private set; } = null!;

    public DateTime CreatedAt { get; private set; }

    public DateTime UpdatedAt { get; private set; }

    public void Renew(Guid userId, string platform, DateTime now)
    {
        UserId = userId;
        Platform = platform;
        UpdatedAt = now;
    }
}
