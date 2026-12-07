using System.Net;
using System.Net.Http.Json;
using TowerHaat.Application.Auth;
using TowerHaat.Tests.Support;

namespace TowerHaat.Tests.Api;

/// <summary>The mobile app keeps its refresh token itself (in the phone's secure storage), not in a cookie.</summary>
public sealed class MobileAuthTests(TowerHaatFactory factory) : IClassFixture<TowerHaatFactory>
{
    private readonly CancellationToken _ct = TestContext.Current.CancellationToken;

    [Fact]
    public async Task Mobile_app_gets_the_refresh_token_in_the_body_and_rotates_it()
    {
        var client = factory.CreateHttpsClient();
        client.DefaultRequestHeaders.Add("X-KBK-Client", "app");
        const string phone = "+919876544444";
        (await client.PostAsJsonAsync("/api/auth/otp", new RequestOtpRequest(phone), _ct)).EnsureSuccessStatusCode();

        var verify = await client.PostAsJsonAsync(
            "/api/auth/verify", new VerifyOtpRequest(phone, factory.Sms.LastCodeFor(phone)), _ct);
        verify.EnsureSuccessStatusCode();
        Assert.False(verify.Headers.Contains("Set-Cookie"));
        var signedIn = (await verify.Content.ReadFromJsonAsync<AuthResponse>(_ct))!;
        Assert.NotNull(signedIn.RefreshToken);

        var refresh = await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(signedIn.RefreshToken), _ct);
        refresh.EnsureSuccessStatusCode();
        var refreshed = (await refresh.Content.ReadFromJsonAsync<AuthResponse>(_ct))!;
        Assert.NotEqual(signedIn.RefreshToken, refreshed.RefreshToken);

        // The rotated token is spent; the new one signs out.
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest("not-a-token"), _ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent,
            (await client.PostAsJsonAsync("/api/auth/logout", new RefreshRequest(refreshed.RefreshToken), _ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await client.PostAsJsonAsync("/api/auth/refresh", new RefreshRequest(refreshed.RefreshToken), _ct)).StatusCode);
    }

}
