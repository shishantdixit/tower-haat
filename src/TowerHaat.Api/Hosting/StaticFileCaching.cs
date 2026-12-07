using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Net.Http.Headers;

namespace TowerHaat.Api.Hosting;

/// <summary>Cache rules for the public pages: HTML is always checked so edits show at once; the icon keeps a day.</summary>
internal static class StaticFileCaching
{
    public const string AlwaysCheck = "no-cache";
    public const string OneDay = "public, max-age=86400";

    public static string For(string path) =>
        Path.GetExtension(path) is ".html" or "" ? AlwaysCheck : OneDay;

    public static StaticFileOptions Options() => new()
    {
        OnPrepareResponse = context =>
            context.Context.Response.Headers[HeaderNames.CacheControl] = For(context.File.Name),
    };
}
