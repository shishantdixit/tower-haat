using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Common;
using TowerHaat.Domain.Notifications;

namespace TowerHaat.Application.Notifications;

public sealed record RegisterDeviceRequest(string Token, string? Platform);

public sealed record RemoveDeviceRequest(string Token);

/// <summary>Phones with the KBK app that receive the signed-in user's notifications.</summary>
public sealed partial class AppDeviceService(IAppDbContext db, TimeProvider time)
{
    public const int MaxDevicesPerUser = 10;

    /// <summary>Saves the phone's token. The same phone registering again (or another user signing in on it) moves it.</summary>
    public async Task RegisterAsync(Guid userId, RegisterDeviceRequest request, CancellationToken cancellationToken)
    {
        var token = request.Token?.Trim() ?? string.Empty;
        if (!ExpoToken().IsMatch(token))
        {
            throw new AppException(ErrorKind.Validation, "This phone sent an invalid notification token.");
        }
        var platform = request.Platform?.Trim().ToLowerInvariant() is "ios" ? "ios" : "android";

        var now = time.GetUtcNow().UtcDateTime;
        var existing = await db.AppDevices.SingleOrDefaultAsync(d => d.Token == token, cancellationToken);
        if (existing is not null)
        {
            existing.Renew(userId, platform, now);
        }
        else
        {
            db.AppDevices.Add(new AppDevice(userId, token, platform, now));

            // Keep the newest few phones; old ones stop receiving rather than piling up.
            var old = await db.AppDevices
                .Where(d => d.UserId == userId)
                .OrderByDescending(d => d.UpdatedAt)
                .Skip(MaxDevicesPerUser - 1)
                .ToListAsync(cancellationToken);
            db.AppDevices.RemoveRange(old);
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Stops notifications to this phone, e.g. on sign-out. Only the user's own device is removed.</summary>
    public async Task RemoveAsync(Guid userId, RemoveDeviceRequest request, CancellationToken cancellationToken)
    {
        var token = request.Token?.Trim() ?? string.Empty;
        var device = await db.AppDevices.SingleOrDefaultAsync(d => d.Token == token && d.UserId == userId, cancellationToken);
        if (device is not null)
        {
            db.AppDevices.Remove(device);
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    [GeneratedRegex(@"^Expo(nent)?PushToken\[[A-Za-z0-9_\-]{8,180}\]$")]
    private static partial Regex ExpoToken();
}
