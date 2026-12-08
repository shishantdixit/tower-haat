using System.Globalization;
using System.Net;
using System.Text;
using Microsoft.Extensions.Options;
using TowerHaat.Application.Common;
using TowerHaat.Application.Directory;

namespace TowerHaat.Api.Public;

/// <summary>
/// A kitchen's shareable link, /k/{id}: posted in WhatsApp groups and printed as a QR code. With the
/// app installed (and app links configured) the phone opens the app; otherwise this page shows the
/// kitchen and its menu, with a button to open or get the app.
/// </summary>
internal static class PublicKitchenEndpoints
{
    public static IEndpointRouteBuilder MapPublicKitchenEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/public/kitchens/{businessId:guid}", async (Guid businessId, DirectoryService directory, CancellationToken ct) =>
            TypedResults.Ok(await directory.GetPublicAsync(businessId, ct)));

        app.MapGet("/k/{businessId:guid}", async (Guid businessId, DirectoryService directory, IOptions<AppLinksOptions> links, CancellationToken ct) =>
        {
            try
            {
                var kitchen = await directory.GetPublicAsync(businessId, ct);
                return Results.Content(Page(kitchen, links.Value), "text/html; charset=utf-8");
            }
            catch (AppException e) when (e.Kind == ErrorKind.NotFound)
            {
                return Results.Content(NotFoundPage(), "text/html; charset=utf-8", statusCode: StatusCodes.Status404NotFound);
            }
        }).ExcludeFromDescription();

        app.MapGet("/.well-known/assetlinks.json", (IOptions<AppLinksOptions> options) =>
        {
            var o = options.Value;
            return o.AndroidSha256Fingerprints.Count == 0
                ? Results.NotFound()
                : Results.Json(new[]
                {
                    new
                    {
                        relation = new[] { "delegate_permission/common.handle_all_urls" },
                        target = new { @namespace = "android_app", package_name = o.AndroidPackage, sha256_cert_fingerprints = o.AndroidSha256Fingerprints },
                    },
                });
        }).ExcludeFromDescription();

        app.MapGet("/.well-known/apple-app-site-association", (IOptions<AppLinksOptions> options) =>
        {
            var o = options.Value;
            return o.AppleTeamId.Length == 0
                ? Results.NotFound()
                : Results.Json(new
                {
                    applinks = new
                    {
                        details = new[] { new { appIDs = new[] { $"{o.AppleTeamId}.{o.IosBundleId}" }, components = new[] { new Dictionary<string, string> { ["/"] = "/k/*" } } } },
                    },
                });
        }).ExcludeFromDescription();

        return app;
    }

    private static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);

    private static string Rupees(decimal amount) =>
        "₹" + amount.ToString(amount % 1 == 0 ? "#,##0" : "#,##0.00", CultureInfo.GetCultureInfo("en-IN"));

    internal static string Page(PublicKitchen k, AppLinksOptions links)
    {
        var menu = new StringBuilder();
        foreach (var item in k.Items)
        {
            var mark = item.IsVeg switch { true => "<span class=veg title=Veg></span>", false => "<span class=nonveg title=Non-veg></span>", _ => "" };
            menu.Append(CultureInfo.InvariantCulture, $"""
                <li class="{(item.IsSoldOut ? "out" : "")}">
                  <div>{mark}<b>{E(item.Name)}</b><span class=price>{Rupees(item.Price)}</span>{(item.Description is null ? "" : $"<small>{E(item.Description)}</small>")}{(item.IsSoldOut ? "<small class=sold>Sold out today</small>" : "")}</div>
                  {(item.PhotoUrl is null ? "" : $"<img src=\"{E(item.PhotoUrl)}\" alt=\"\" loading=lazy>")}
                </li>
                """);
        }
        var photo = k.PhotoUrls.Count > 0 ? $"<img class=cover src=\"{E(k.PhotoUrls[0])}\" alt=\"\">" : "";
        var hours = k.OpensAt == k.ClosesAt ? "Open all day" : $"{k.OpensAt}–{k.ClosesAt}";
        var stores = string.Join(" ", new[]
        {
            links.PlayStoreUrl.Length > 0 ? $"<a class=store href=\"{E(links.PlayStoreUrl)}\">Get it on Google Play</a>" : "",
            links.AppStoreUrl.Length > 0 ? $"<a class=store href=\"{E(links.AppStoreUrl)}\">Download on the App Store</a>" : "",
        }.Where(s => s.Length > 0));

        return $$"""
            <!doctype html>
            <html lang="en">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>{{E(k.Name)}} · KBK</title>
            <meta property="og:title" content="{{E(k.Name)}} on KBK">
            <meta property="og:description" content="{{E(k.CategoryName)}} · {{E(k.HomeSocietyName)}}. See the menu and order in the KBK app.">
            {{(k.PhotoUrls.Count > 0 ? $"<meta property=\"og:image\" content=\"{E(k.PhotoUrls[0])}\">" : "")}}
            <link rel="icon" href="/kbk-icon.png">
            <style>
            *{box-sizing:border-box}body{margin:0;background:#f6f5f3;color:#1c1b1f;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
            main{max-width:560px;margin:0 auto;padding:0 0 96px}.cover{width:100%;height:240px;object-fit:cover;display:block}
            .card{background:#fff;margin:-28px 16px 16px;position:relative;border-radius:22px;padding:18px;box-shadow:0 6px 20px rgba(28,27,31,.08)}
            h1{margin:0;font-size:24px}.muted{color:#6b6a70;font-size:14px;margin:4px 0}
            ul{list-style:none;margin:0 16px;padding:0}li{display:flex;gap:14px;justify-content:space-between;padding:16px 0;border-bottom:1px solid #ebe9e5}
            li b{display:block}li small{display:block;color:#6b6a70}.price{display:block;font-weight:700}.sold{color:#d93025!important}
            li img{width:96px;height:84px;object-fit:cover;border-radius:12px;flex-shrink:0}li.out{opacity:.55}
            .veg,.nonveg{display:inline-block;width:12px;height:12px;border:1.5px solid #1e8e3e;border-radius:2px;margin-right:6px;position:relative;top:1px}
            .veg::after,.nonveg::after{content:'';position:absolute;inset:2.5px;border-radius:50%;background:#1e8e3e}.nonveg{border-color:#9a3412}.nonveg::after{background:#9a3412}
            .bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #ebe9e5;padding:12px 16px calc(12px + env(safe-area-inset-bottom))}
            .open{display:block;max-width:528px;margin:0 auto;text-align:center;background:#e4572e;color:#fff;font-weight:800;padding:14px;border-radius:14px;text-decoration:none}
            .stores{text-align:center;margin:12px 16px}.store{display:inline-block;margin:4px;color:#e4572e;font-weight:700}
            h2{margin:24px 16px 4px;font-size:20px}footer{text-align:center;color:#9c9aa1;font-size:13px;margin-top:24px}
            </style>
            </head>
            <body>
            <main>
            {{photo}}
            <section class="card"{{(photo.Length == 0 ? " style=\"margin-top:16px\"" : "")}}>
            <h1>{{E(k.Name)}}</h1>
            <p class="muted">{{E(k.CategoryName)}} · {{E(k.HomeSocietyName)}} · {{E(hours)}}</p>
            {{(k.Description is null ? "" : $"<p>{E(k.Description)}</p>")}}
            <p class="muted">Delivers to {{E(string.Join(", ", k.DeliverySocieties))}}</p>
            {{(k.FssaiNumber is null ? "" : $"<p class=muted>FSSAI licence {E(k.FssaiNumber)}</p>")}}
            </section>
            {{(k.Items.Count > 0 ? $"<h2>Menu</h2><ul>{menu}</ul>" : "")}}
            <div class="stores">{{stores}}</div>
            <footer>KBK · Khana Banao Kamao · <a href="/privacy">Privacy</a></footer>
            </main>
            <div class="bar"><a class="open" href="kbk://k/{{k.Id}}">Order in the KBK app</a></div>
            </body>
            </html>
            """;
    }

    private static string NotFoundPage() => """
        <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Kitchen not found · KBK</title></head>
        <body style="font:16px system-ui,sans-serif;text-align:center;padding:48px 16px;color:#1c1b1f">
        <h1>This kitchen is not on KBK right now</h1><p><a href="/">KBK · Khana Banao Kamao</a></p></body></html>
        """;
}
