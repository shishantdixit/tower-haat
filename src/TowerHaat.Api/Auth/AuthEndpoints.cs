using TowerHaat.Application.Auth;

namespace TowerHaat.Api.Auth;

internal static class AuthEndpoints
{
    public const string RateLimitPolicy = "auth";

    /// <summary>Sent by the mobile app: refresh tokens travel in JSON bodies and live in the phone's secure storage.</summary>
    public const string AppClientHeader = "X-KBK-Client";

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth");

        // Only code requests and checks are limited per IP. Refresh runs on every app load, and a
        // whole society can share one public IP, so limiting it would sign people out.
        group.MapPost("/otp", async (RequestOtpRequest request, AuthService auth, CancellationToken ct) =>
                TypedResults.Ok(await auth.RequestOtpAsync(request, ct)))
            .RequireRateLimiting(RateLimitPolicy);

        group.MapPost("/verify", async (VerifyOtpRequest request, AuthService auth, HttpContext http, CancellationToken ct) =>
                TypedResults.Ok(SignIn(http, await auth.VerifyOtpAsync(request, ct))))
            .RequireRateLimiting(RateLimitPolicy);

        group.MapPost("/refresh", async (AuthService auth, HttpContext http, CancellationToken ct) =>
        {
            try
            {
                return TypedResults.Ok(SignIn(http, await auth.RefreshAsync(await ReadRefreshTokenAsync(http, ct), ct)));
            }
            catch
            {
                if (!IsApp(http.Request))
                {
                    RefreshCookie.Delete(http.Response);
                }
                throw;
            }
        });

        group.MapPost("/logout", async (AuthService auth, HttpContext http, CancellationToken ct) =>
        {
            await auth.LogoutAsync(await ReadRefreshTokenAsync(http, ct), ct);
            if (!IsApp(http.Request))
            {
                RefreshCookie.Delete(http.Response);
            }
            return TypedResults.NoContent();
        });

        return app;
    }

    private static bool IsApp(HttpRequest request) =>
        string.Equals(request.Headers[AppClientHeader], "app", StringComparison.OrdinalIgnoreCase);

    private static async Task<string?> ReadRefreshTokenAsync(HttpContext http, CancellationToken cancellationToken)
    {
        if (!IsApp(http.Request))
        {
            return RefreshCookie.Read(http.Request);
        }
        if (http.Request.ContentLength is 0 || !http.Request.HasJsonContentType())
        {
            return null;
        }
        var body = await http.Request.ReadFromJsonAsync<RefreshRequest>(cancellationToken);
        return body?.RefreshToken;
    }

    /// <summary>The web app gets the refresh token as a cookie; the mobile app gets it in the body.</summary>
    private static AuthResponse SignIn(HttpContext http, AuthResult result)
    {
        if (IsApp(http.Request))
        {
            return new AuthResponse(
                result.AccessToken, result.AccessTokenExpiresAt, result.User, result.RefreshToken, result.RefreshTokenExpiresAt);
        }
        RefreshCookie.Write(http.Response, result.RefreshToken, result.RefreshTokenExpiresAt);
        return new AuthResponse(result.AccessToken, result.AccessTokenExpiresAt, result.User);
    }
}
