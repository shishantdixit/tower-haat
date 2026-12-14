using System.Net;
using System.Net.Http.Json;
using TowerHaat.Application.Businesses;
using TowerHaat.Application.Catalog;
using TowerHaat.Application.Common;
using TowerHaat.Application.Directory;
using TowerHaat.Domain.Societies;
using TowerHaat.Tests.Support;

namespace TowerHaat.Tests.Directory;

/// <summary>A kitchen's shareable link shows it to anyone, without signing in.</summary>
public sealed class PublicKitchenTests : IDisposable
{
    private readonly BusinessHarness _h = new();

    [Fact]
    public async Task Active_kitchen_is_shown_without_a_society_and_pending_ones_are_not()
    {
        var (owner, id) = await _h.BusinessAsync();
        await _h.As(Society.AceDivinoId).Catalog.CreateAsync(owner, new SaveItemRequest("Thali", null, 120, true, null, true, false, 1), _h.Ct);
        await _h.As(Society.AceDivinoId).Catalog.CreateAsync(owner, new SaveItemRequest("Secret", null, 99, true, null, true, true, 2), _h.Ct);
        var (_, pending) = await _h.BusinessAsync("Pending Kitchen", approve: false);

        var kitchen = await _h.As(societyId: null).Directory.GetPublicAsync(id, _h.Ct);

        Assert.Equal(("Asha's Kitchen", "Ace Divino"), (kitchen.Name, kitchen.HomeSocietyName));
        Assert.Equal(["Thali"], kitchen.Items.Select(i => i.Name));
        Assert.Equal(["Ace Divino"], kitchen.DeliverySocieties);
        var error = await Assert.ThrowsAsync<AppException>(() => _h.As(societyId: null).Directory.GetPublicAsync(pending, _h.Ct));
        Assert.Equal(ErrorKind.NotFound, error.Kind);
    }

    public void Dispose() => _h.Dispose();
}

/// <summary>The /k/{id} page and the app-link files over HTTP.</summary>
public sealed class PublicKitchenPageTests(TowerHaatFactory factory) : IClassFixture<TowerHaatFactory>
{
    private readonly CancellationToken _ct = TestContext.Current.CancellationToken;

    [Fact]
    public async Task Kitchen_link_opens_a_page_with_the_menu_and_an_open_in_app_button()
    {
        var owner = factory.CreateHttpsClient();
        await factory.SignUpAsync(owner, "+919855511001", "Asha", _ct);
        var business = await (await owner.PostAsJsonAsync("/api/my/business",
                new SaveBusinessRequest(BusinessHarness.Food, BusinessHarness.HomeKitchen, "Asha's <Rasoi>", null, null, null, null), _ct))
            .Content.ReadFromJsonAsync<OwnerBusinessResponse>(HttpSignIn.Json, _ct);
        (await owner.PostAsJsonAsync("/api/my/business/items", new SaveItemRequest("Rajma chawal", null, 120, true, null, true, false, 0), _ct)).EnsureSuccessStatusCode();
        var admin = factory.CreateHttpsClient();
        await factory.SignInAsync(admin, TowerHaatFactory.AdminPhone, _ct);
        (await admin.PostAsJsonAsync($"/api/admin/businesses/{business!.Id}/approve", new BusinessDecisionRequest(null), _ct)).EnsureSuccessStatusCode();

        var anyone = factory.CreateHttpsClient();
        var page = await anyone.GetStringAsync($"/k/{business.Id}", _ct);
        var json = await anyone.GetFromJsonAsync<PublicKitchen>($"/api/public/kitchens/{business.Id}", HttpSignIn.Json, _ct);

        Assert.Contains("Asha&#39;s &lt;Rasoi&gt;", page);
        Assert.Contains("Rajma chawal", page);
        Assert.Contains($"kbk://k/{business.Id}", page);
        Assert.Equal("Rajma chawal", Assert.Single(json!.Items).Name);
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync($"/k/{Guid.NewGuid()}", _ct)).StatusCode);
    }

    [Fact]
    public async Task Old_web_app_unregisters_itself_and_its_pages_go_home()
    {
        var browser = factory.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

        Assert.Equal(HttpStatusCode.NotFound, (await browser.GetAsync("/ngsw.json", _ct)).StatusCode);
        Assert.Contains("registration.unregister()", await browser.GetStringAsync("/ngsw-worker.js", _ct));

        var page = new HttpRequestMessage(HttpMethod.Get, "/customer");
        page.Headers.Accept.ParseAdd("text/html");
        var response = await browser.SendAsync(page, _ct);
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/", response.Headers.Location?.OriginalString);
        Assert.Equal(HttpStatusCode.NotFound, (await browser.GetAsync("/api/nothing-here", _ct)).StatusCode);
    }

    [Fact]
    public async Task App_link_files_are_hidden_until_configured()
    {
        var client = factory.CreateHttpsClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/.well-known/assetlinks.json", _ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/.well-known/apple-app-site-association", _ct)).StatusCode);
    }
}
