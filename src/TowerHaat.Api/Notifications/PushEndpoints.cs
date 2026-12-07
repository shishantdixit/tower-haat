using System.Security.Claims;
using TowerHaat.Api.Auth;
using TowerHaat.Application.Notifications;

namespace TowerHaat.Api.Notifications;

/// <summary>Phones with the KBK app register here for notifications (Expo push).</summary>
internal static class PushEndpoints
{
    public static IEndpointRouteBuilder MapPushEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/push").RequireAuthorization();

        group.MapPost("/devices", async (RegisterDeviceRequest request, ClaimsPrincipal user, AppDeviceService devices, CancellationToken ct) =>
        {
            await devices.RegisterAsync(user.GetUserId(), request, ct);
            return TypedResults.NoContent();
        });

        group.MapPost("/devices/remove", async (RemoveDeviceRequest request, ClaimsPrincipal user, AppDeviceService devices, CancellationToken ct) =>
        {
            await devices.RemoveAsync(user.GetUserId(), request, ct);
            return TypedResults.NoContent();
        });

        return app;
    }
}
