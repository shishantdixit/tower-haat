using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TowerHaat.Application.Notifications;

namespace TowerHaat.Infrastructure.Push;

/// <summary>
/// Sends to the Expo push service in batches of up to 100. A ticket with "DeviceNotRegistered" means
/// the app was removed or its token changed, so the device is reported gone.
/// </summary>
public sealed partial class ExpoPushSender(HttpClient http, IOptions<ExpoPushOptions> options, ILogger<ExpoPushSender> logger)
    : IAppPushSender
{
    public static readonly Uri Endpoint = new("https://exp.host/--/api/v2/push/send");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public async Task<IReadOnlyList<PushResult>> SendAsync(IReadOnlyList<AppPushMessage> messages, CancellationToken cancellationToken)
    {
        var results = new List<PushResult>(messages.Count);
        foreach (var batch in messages.Chunk(100))
        {
            results.AddRange(await SendBatchAsync(batch, cancellationToken));
        }
        return results;
    }

    private async Task<PushResult[]> SendBatchAsync(AppPushMessage[] batch, CancellationToken cancellationToken)
    {
        var body = batch.Select(m => new ExpoMessage(
            m.Token,
            m.Title,
            m.Body,
            new Dictionary<string, string> { ["url"] = m.Url, ["tag"] = m.Tag },
            "default",
            "high",
            "orders")).ToArray();

        using var request = new HttpRequestMessage(HttpMethod.Post, Endpoint) { Content = JsonContent.Create(body, options: Json) };
        if (options.Value.AccessToken.Length > 0)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.Value.AccessToken);
        }

        try
        {
            using var response = await http.SendAsync(request, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                LogRejected((int)response.StatusCode);
                return [.. batch.Select(_ => PushResult.Failed)];
            }

            var tickets = await response.Content.ReadFromJsonAsync<ExpoResponse>(Json, cancellationToken);
            return [.. batch.Select((_, i) => tickets?.Data is { } data && i < data.Count ? ToResult(data[i]) : PushResult.Failed)];
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
        {
            LogFailed(e);
            return [.. batch.Select(_ => PushResult.Failed)];
        }
    }

    private static PushResult ToResult(ExpoTicket ticket) =>
        ticket.Status == "ok" ? PushResult.Sent
        : ticket.Details?.Error == "DeviceNotRegistered" ? PushResult.Gone
        : PushResult.Failed;

    private sealed record ExpoMessage(
        string To,
        string Title,
        string Body,
        Dictionary<string, string> Data,
        string Sound,
        string Priority,
        string ChannelId);

    private sealed record ExpoResponse(List<ExpoTicket>? Data);

    private sealed record ExpoTicket(string Status, string? Message, ExpoTicketDetails? Details);

    private sealed record ExpoTicketDetails(string? Error);

    [LoggerMessage(Level = LogLevel.Warning, Message = "The Expo push service refused a batch with status {Status}")]
    private partial void LogRejected(int status);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Sending to the Expo push service failed")]
    private partial void LogFailed(Exception exception);
}
