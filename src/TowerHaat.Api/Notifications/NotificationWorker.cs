using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Notifications;

namespace TowerHaat.Api.Notifications;

/// <summary>
/// Delivers queued notifications: a live event to open apps, then a push to every phone with the
/// KBK app (Expo) and every browser with web push.
/// </summary>
internal sealed partial class NotificationWorker(
    ChannelNotificationQueue queue,
    IHubContext<OrdersHub> hub,
    IServiceScopeFactory scopes,
    ILogger<NotificationWorker> logger) : BackgroundService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var notification in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await DeliverAsync(notification, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                LogFailed(e);
            }
        }
    }

    internal async Task DeliverAsync(UserNotification notification, CancellationToken cancellationToken)
    {
        if (notification.Event is { } orderChanged)
        {
            await hub.Clients.User(notification.UserId.ToString()).SendAsync(OrdersHub.OrderChanged, orderChanged, cancellationToken);
        }

        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IAppDbContext>();
        var gone = await SendToAppsAsync(scope, db, notification, cancellationToken);
        gone |= await SendWebPushAsync(scope, db, notification, cancellationToken);
        if (gone)
        {
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private static async Task<bool> SendToAppsAsync(
        IServiceScope scope, IAppDbContext db, UserNotification notification, CancellationToken cancellationToken)
    {
        var devices = await db.AppDevices.Where(d => d.UserId == notification.UserId).ToListAsync(cancellationToken);
        if (devices.Count == 0)
        {
            return false;
        }

        var sender = scope.ServiceProvider.GetRequiredService<IAppPushSender>();
        var url = AppUrl(notification.Url);
        var results = await sender.SendAsync(
            devices.Select(d => new AppPushMessage(d.Token, notification.Title, notification.Body, url, notification.Tag)).ToList(),
            cancellationToken);
        var gone = devices.Where((_, i) => i < results.Count && results[i] == PushResult.Gone).ToList();
        db.AppDevices.RemoveRange(gone);
        return gone.Count > 0;
    }

    private static async Task<bool> SendWebPushAsync(
        IServiceScope scope, IAppDbContext db, UserNotification notification, CancellationToken cancellationToken)
    {
        var sender = scope.ServiceProvider.GetRequiredService<IPushSender>();
        if (!sender.IsConfigured)
        {
            return false;
        }

        var subscriptions = await db.PushSubscriptions.Where(s => s.UserId == notification.UserId).ToListAsync(cancellationToken);
        var payload = Payload(notification);
        var topic = notification.Event?.OrderId.ToString("N");
        var gone = false;
        foreach (var subscription in subscriptions)
        {
            var result = await sender.SendAsync(new PushTarget(subscription.Endpoint, subscription.P256dh, subscription.Auth), payload, topic, cancellationToken);
            if (result == PushResult.Gone)
            {
                db.PushSubscriptions.Remove(subscription);
                gone = true;
            }
        }
        return gone;
    }

    /// <summary>The app screen for a notification's link: its routes differ from the web app's.</summary>
    internal static string AppUrl(string url) =>
        url.StartsWith("/customer/orders/", StringComparison.Ordinal) ? "/order/" + url["/customer/orders/".Length..]
        : url.StartsWith("/owner/orders/", StringComparison.Ordinal) ? "/owner/order/" + url["/owner/orders/".Length..]
        : url;

    /// <summary>The shape Angular's service worker shows as a notification, opening the URL when tapped.</summary>
    internal static string Payload(UserNotification n) => JsonSerializer.Serialize(new
    {
        notification = new
        {
            title = n.Title,
            body = n.Body,
            icon = "/icons/icon-192x192.png",
            badge = "/icons/icon-72x72.png",
            tag = n.Tag,
            renotify = true,
            data = new
            {
                url = n.Url,
                onActionClick = new { @default = new { operation = "navigateLastFocusedOrOpen", url = n.Url } },
            },
        },
    }, Json);

    [LoggerMessage(Level = LogLevel.Error, Message = "Delivering a notification failed")]
    private partial void LogFailed(Exception exception);
}
