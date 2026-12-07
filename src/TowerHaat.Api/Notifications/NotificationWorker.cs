using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Notifications;

namespace TowerHaat.Api.Notifications;

/// <summary>Delivers queued notifications: a live event to open apps, then a push to every phone of the user.</summary>
internal sealed partial class NotificationWorker(
    ChannelNotificationQueue queue,
    IHubContext<OrdersHub> hub,
    IServiceScopeFactory scopes,
    ILogger<NotificationWorker> logger) : BackgroundService
{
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
        if (await SendToAppsAsync(scope, db, notification, cancellationToken))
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
        var results = await sender.SendAsync(
            devices.Select(d => new AppPushMessage(d.Token, notification.Title, notification.Body, notification.Url, notification.Tag)).ToList(),
            cancellationToken);
        var gone = devices.Where((_, i) => i < results.Count && results[i] == PushResult.Gone).ToList();
        db.AppDevices.RemoveRange(gone);
        return gone.Count > 0;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Delivering a notification failed")]
    private partial void LogFailed(Exception exception);
}
