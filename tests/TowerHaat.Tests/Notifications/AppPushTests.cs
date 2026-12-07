using System.Net;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using TowerHaat.Application.Common;
using TowerHaat.Application.Notifications;
using TowerHaat.Domain.Societies;
using TowerHaat.Infrastructure.Push;
using TowerHaat.Tests.Support;

namespace TowerHaat.Tests.Notifications;

/// <summary>Phones with the KBK app get notifications through the Expo push service.</summary>
public sealed class AppPushTests : IDisposable
{
    private readonly BusinessHarness _h = new();

    [Fact]
    public async Task A_phone_registers_once_and_moves_to_whoever_signs_in_on_it()
    {
        var asha = await _h.ResidentAsync();
        var ravi = await _h.ResidentAsync();
        var devices = new AppDeviceService(_h.As(Society.AceDivinoId).Db, _h.Time);

        await devices.RegisterAsync(asha, new RegisterDeviceRequest("ExponentPushToken[abcdEFGH1234]", "ios"), _h.Ct);
        await devices.RegisterAsync(ravi, new RegisterDeviceRequest("ExponentPushToken[abcdEFGH1234]", "android"), _h.Ct);

        var device = Assert.Single(_h.As(Society.AceDivinoId).Db.AppDevices);
        Assert.Equal((ravi, "android"), (device.UserId, device.Platform));

        // Only the owner of the device can remove it.
        await devices.RemoveAsync(asha, new RemoveDeviceRequest("ExponentPushToken[abcdEFGH1234]"), _h.Ct);
        Assert.Single(_h.As(Society.AceDivinoId).Db.AppDevices);
        await devices.RemoveAsync(ravi, new RemoveDeviceRequest("ExponentPushToken[abcdEFGH1234]"), _h.Ct);
        Assert.Empty(_h.As(Society.AceDivinoId).Db.AppDevices);
    }

    [Fact]
    public async Task Tokens_that_are_not_Expo_push_tokens_are_refused()
    {
        var user = await _h.ResidentAsync();
        var devices = new AppDeviceService(_h.As(Society.AceDivinoId).Db, _h.Time);

        var error = await Assert.ThrowsAsync<AppException>(
            () => devices.RegisterAsync(user, new RegisterDeviceRequest("https://evil.example.com", "android"), _h.Ct));

        Assert.Equal(ErrorKind.Validation, error.Kind);
    }

    [Fact]
    public async Task Sender_posts_to_Expo_and_reports_uninstalled_apps_as_gone()
    {
        var handler = new ReplyHandler("""
            {"data":[{"status":"ok","id":"1"},{"status":"error","message":"not registered","details":{"error":"DeviceNotRegistered"}},{"status":"error","details":{"error":"MessageRateExceeded"}}]}
            """);
        var sender = new ExpoPushSender(
            new HttpClient(handler), Options.Create(new ExpoPushOptions { AccessToken = "secret" }), NullLogger<ExpoPushSender>.Instance);

        var results = await sender.SendAsync(
            [
                new("ExponentPushToken[a]", "New order #1", "1 × Thali", "/owner/order/1", "order-1"),
                new("ExponentPushToken[b]", "New order #1", "1 × Thali", "/owner/order/1", "order-1"),
                new("ExponentPushToken[c]", "New order #1", "1 × Thali", "/owner/order/1", "order-1"),
            ],
            _h.Ct);

        Assert.Equal([PushResult.Sent, PushResult.Gone, PushResult.Failed], results);
        Assert.Equal(ExpoPushSender.Endpoint, handler.Request!.RequestUri);
        Assert.Equal("Bearer secret", handler.Request.Headers.Authorization!.ToString());
        Assert.Contains("\"to\":\"ExponentPushToken[a]\"", handler.Body);
        Assert.Contains("\"url\":\"/owner/order/1\"", handler.Body);
        Assert.Contains("\"channelId\":\"orders\"", handler.Body);
    }

    [Fact]
    public async Task Sender_reports_failure_when_Expo_cannot_be_reached()
    {
        var sender = new ExpoPushSender(
            new HttpClient(new ReplyHandler("", HttpStatusCode.ServiceUnavailable)),
            Options.Create(new ExpoPushOptions()),
            NullLogger<ExpoPushSender>.Instance);

        var results = await sender.SendAsync([new("ExponentPushToken[a]", "t", "b", "/", "x")], _h.Ct);

        Assert.Equal([PushResult.Failed], results);
    }

    public void Dispose() => _h.Dispose();

    private sealed class ReplyHandler(string json, HttpStatusCode status = HttpStatusCode.OK) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }

        public string Body { get; private set; } = string.Empty;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Request = request;
            Body = await request.Content!.ReadAsStringAsync(cancellationToken);
            return new HttpResponseMessage(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };
        }
    }
}
