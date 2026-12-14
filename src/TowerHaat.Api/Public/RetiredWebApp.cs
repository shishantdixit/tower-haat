namespace TowerHaat.Api.Public;

/// <summary>
/// The old Angular web app (retired in N5) installed a service worker that keeps serving its cached
/// pages, and its files may still sit on the server because deploys never delete files. This
/// answers its update check with 404 and replaces its worker with one that clears the caches and
/// unregisters, so browsers drop the old app; old page links go to the home page.
/// </summary>
public static class RetiredWebApp
{
    public const string KillSwitchWorker = """
        self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', (event) => {
          event.waitUntil((async () => {
            await self.clients.claim();
            for (const key of await caches.keys()) await caches.delete(key);
            await self.registration.unregister();
            for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
          })());
        });
        """;

    private static readonly string[] AppPrefixes = ["/api", "/hubs", "/media", "/k/", "/.well-known"];

    public static IApplicationBuilder UseRetiredWebApp(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            var path = context.Request.Path.Value ?? "/";
            if (path.Equals("/ngsw.json", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                context.Response.Headers.CacheControl = "no-store";
                return;
            }
            if (path.Equals("/ngsw-worker.js", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/safety-worker.js", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.ContentType = "text/javascript";
                context.Response.Headers.CacheControl = "no-store";
                await context.Response.WriteAsync(KillSwitchWorker, context.RequestAborted);
                return;
            }

            await next(context);

            // An old web-app page (/customer, /owner/orders, ...) opened in a browser: go home.
            if (context.Response.StatusCode == StatusCodes.Status404NotFound
                && !context.Response.HasStarted
                && HttpMethods.IsGet(context.Request.Method)
                && !Path.HasExtension(path)
                && !AppPrefixes.Any(p => path.StartsWith(p, StringComparison.OrdinalIgnoreCase))
                && context.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.Redirect("/");
            }
        });
}
